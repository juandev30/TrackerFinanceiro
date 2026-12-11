from __future__ import annotations

import datetime as dt
from decimal import Decimal
from uuid import UUID

from sqlalchemy import Select, case, extract, func, or_, select
from sqlalchemy.orm import Session

from app.models import Category, Transaction, TransactionType
from app.schemas.transaction import SortField, SortOrder, TransactionFilters

ZERO = Decimal("0")


def _escape_like(term: str) -> str:
    return term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


class TransactionRepository:
    """Acesso a transações. Toda consulta é escopada pelo user_id (isolamento entre usuários)."""

    def __init__(self, db: Session) -> None:
        self.db = db

    # ------------------------------------------------------------------ CRUD
    def get(self, user_id: UUID, transaction_id: UUID) -> Transaction | None:
        return self.db.scalar(
            select(Transaction).where(Transaction.id == transaction_id, Transaction.user_id == user_id)
        )

    def add(self, transaction: Transaction) -> Transaction:
        self.db.add(transaction)
        self.db.flush()
        self.db.refresh(transaction)
        return transaction

    def delete(self, transaction: Transaction) -> None:
        self.db.delete(transaction)
        self.db.flush()

    # --------------------------------------------------------------- listagem
    def _filtered(self, user_id: UUID, f: TransactionFilters) -> Select:
        stmt = select(Transaction).where(Transaction.user_id == user_id)
        if f.type:
            stmt = stmt.where(Transaction.type == f.type.value)
        if f.category_id:
            stmt = stmt.where(Transaction.category_id == f.category_id)
        if f.start_date:
            stmt = stmt.where(Transaction.date >= f.start_date)
        if f.end_date:
            stmt = stmt.where(Transaction.date <= f.end_date)
        if f.min_amount is not None:
            stmt = stmt.where(Transaction.amount >= f.min_amount)
        if f.max_amount is not None:
            stmt = stmt.where(Transaction.amount <= f.max_amount)
        if f.search and f.search.strip():
            pattern = f"%{_escape_like(f.search.strip())}%"
            stmt = stmt.where(
                or_(
                    Transaction.description.ilike(pattern, escape="\\"),
                    Transaction.notes.ilike(pattern, escape="\\"),
                )
            )
        return stmt

    def list(
        self, user_id: UUID, f: TransactionFilters, page: int, page_size: int
    ) -> tuple[list[Transaction], int]:
        base = self._filtered(user_id, f)
        total = self.db.scalar(select(func.count()).select_from(base.subquery())) or 0

        column = {
            SortField.DATE: Transaction.date,
            SortField.AMOUNT: Transaction.amount,
            SortField.DESCRIPTION: Transaction.description,
        }[f.sort_by]
        primary = column.asc() if f.order == SortOrder.ASC else column.desc()
        stmt = (
            base.order_by(primary, Transaction.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return list(self.db.scalars(stmt).unique().all()), total

    def list_all(self, user_id: UUID, f: TransactionFilters) -> list[Transaction]:
        stmt = self._filtered(user_id, f).order_by(Transaction.date.asc(), Transaction.created_at.asc())
        return list(self.db.scalars(stmt).unique().all())

    def summarize(self, user_id: UUID, f: TransactionFilters) -> tuple[Decimal, Decimal, int]:
        sub = self._filtered(user_id, f).subquery()
        row = self.db.execute(
            select(
                func.coalesce(func.sum(case((sub.c.type == "income", sub.c.amount))), 0),
                func.coalesce(func.sum(case((sub.c.type == "expense", sub.c.amount))), 0),
                func.count(sub.c.id),
            )
        ).one()
        return Decimal(row[0]), Decimal(row[1]), int(row[2])

    def recent(self, user_id: UUID, limit: int = 8) -> list[Transaction]:
        stmt = (
            select(Transaction)
            .where(Transaction.user_id == user_id)
            .order_by(Transaction.date.desc(), Transaction.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).unique().all())

    # ------------------------------------------------------------- agregações
    def totals_by_type(
        self, user_id: UUID, start: dt.date | None = None, end: dt.date | None = None
    ) -> dict[str, Decimal]:
        stmt = select(Transaction.type, func.sum(Transaction.amount)).where(Transaction.user_id == user_id)
        if start:
            stmt = stmt.where(Transaction.date >= start)
        if end:
            stmt = stmt.where(Transaction.date <= end)
        rows = self.db.execute(stmt.group_by(Transaction.type)).all()
        totals = {TransactionType.INCOME.value: ZERO, TransactionType.EXPENSE.value: ZERO}
        for type_, total in rows:
            totals[type_] = Decimal(total or 0)
        return totals

    def totals_by_category(
        self, user_id: UUID, type_: str, start: dt.date, end: dt.date
    ) -> list[tuple[Category, Decimal, int]]:
        stmt = (
            select(Category, func.sum(Transaction.amount), func.count(Transaction.id))
            .join(Transaction, Transaction.category_id == Category.id)
            .where(
                Transaction.user_id == user_id,
                Transaction.type == type_,
                Transaction.date >= start,
                Transaction.date <= end,
            )
            .group_by(Category.id)
            .order_by(func.sum(Transaction.amount).desc())
        )
        return [(c, Decimal(total or 0), int(cnt)) for c, total, cnt in self.db.execute(stmt).all()]

    def monthly_totals(self, user_id: UUID, start: dt.date, end: dt.date) -> list[tuple[int, int, str, Decimal]]:
        year = extract("year", Transaction.date)
        month = extract("month", Transaction.date)
        stmt = (
            select(year, month, Transaction.type, func.sum(Transaction.amount))
            .where(Transaction.user_id == user_id, Transaction.date >= start, Transaction.date <= end)
            .group_by(year, month, Transaction.type)
        )
        return [(int(y), int(m), t, Decimal(s or 0)) for y, m, t, s in self.db.execute(stmt).all()]

    def daily_totals(self, user_id: UUID, start: dt.date, end: dt.date) -> list[tuple[dt.date, str, Decimal]]:
        stmt = (
            select(Transaction.date, Transaction.type, func.sum(Transaction.amount))
            .where(Transaction.user_id == user_id, Transaction.date >= start, Transaction.date <= end)
            .group_by(Transaction.date, Transaction.type)
            .order_by(Transaction.date)
        )
        return [(d, t, Decimal(s or 0)) for d, t, s in self.db.execute(stmt).all()]

    def balance_before(self, user_id: UUID, before: dt.date) -> Decimal:
        totals = self.totals_by_type(user_id, end=before - dt.timedelta(days=1))
        return totals["income"] - totals["expense"]

    def largest(self, user_id: UUID, type_: str, start: dt.date, end: dt.date) -> Transaction | None:
        stmt = (
            select(Transaction)
            .where(
                Transaction.user_id == user_id,
                Transaction.type == type_,
                Transaction.date >= start,
                Transaction.date <= end,
            )
            .order_by(Transaction.amount.desc())
            .limit(1)
        )
        return self.db.scalars(stmt).unique().first()

    def expense_rows(self, user_id: UUID, start: dt.date, end: dt.date) -> list[tuple[dt.date, str, Decimal]]:
        """(data, descrição, valor) das despesas do período — usado na detecção de padrões."""
        stmt = select(Transaction.date, Transaction.description, Transaction.amount).where(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.date >= start,
            Transaction.date <= end,
        )
        return [(d, desc, Decimal(a)) for d, desc, a in self.db.execute(stmt).all()]

    def first_transaction_date(self, user_id: UUID) -> dt.date | None:
        return self.db.scalar(select(func.min(Transaction.date)).where(Transaction.user_id == user_id))

    def count(self, user_id: UUID) -> int:
        return self.db.scalar(select(func.count(Transaction.id)).where(Transaction.user_id == user_id)) or 0
