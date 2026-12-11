from __future__ import annotations

import math
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError, NotFoundError
from app.models import Transaction
from app.repositories.category_repository import CategoryRepository
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.common import Page
from app.schemas.transaction import (
    TransactionCreate,
    TransactionFilters,
    TransactionRead,
    TransactionSummary,
    TransactionUpdate,
)


class TransactionService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = TransactionRepository(db)
        self.categories = CategoryRepository(db)

    def _validate_category(self, user_id: UUID, category_id: UUID, type_: str) -> None:
        category = self.categories.get(user_id, category_id)
        if category is None:
            raise NotFoundError("Categoria não encontrada.")
        if category.type != type_:
            kind = "receita" if type_ == "income" else "despesa"
            raise BusinessRuleError(f"A categoria escolhida não é uma categoria de {kind}.")

    def list(
        self, user_id: UUID, filters: TransactionFilters, page: int, page_size: int
    ) -> Page[TransactionRead]:
        items, total = self.repo.list(user_id, filters, page, page_size)
        return Page[TransactionRead](
            items=[TransactionRead.model_validate(t) for t in items],
            total=total,
            page=page,
            page_size=page_size,
            pages=max(1, math.ceil(total / page_size)),
        )

    def summary(self, user_id: UUID, filters: TransactionFilters) -> TransactionSummary:
        income, expense, count = self.repo.summarize(user_id, filters)
        return TransactionSummary(
            total_income=income, total_expense=expense, balance=income - expense, count=count
        )

    def get(self, user_id: UUID, transaction_id: UUID) -> Transaction:
        transaction = self.repo.get(user_id, transaction_id)
        if transaction is None:
            raise NotFoundError("Transação não encontrada.")
        return transaction

    def create(self, user_id: UUID, data: TransactionCreate) -> Transaction:
        self._validate_category(user_id, data.category_id, data.type.value)
        transaction = self.repo.add(
            Transaction(
                user_id=user_id,
                category_id=data.category_id,
                type=data.type.value,
                description=data.description,
                amount=data.amount,
                date=data.date,
                notes=data.notes,
            )
        )
        self.db.commit()
        self.db.refresh(transaction)
        return transaction

    def update(self, user_id: UUID, transaction_id: UUID, data: TransactionUpdate) -> Transaction:
        transaction = self.get(user_id, transaction_id)
        changes = data.model_dump(exclude_unset=True)
        for required in ("type", "description", "amount", "date", "category_id"):
            if required in changes and changes[required] is None:
                raise BusinessRuleError(f"O campo '{required}' não pode ser nulo.")

        new_type = changes.get("type", transaction.type)
        new_type = new_type.value if hasattr(new_type, "value") else new_type
        new_category = changes.get("category_id", transaction.category_id)
        if "type" in changes or "category_id" in changes:
            self._validate_category(user_id, new_category, new_type)

        for field, value in changes.items():
            if field == "type":
                value = new_type
            if field == "description":
                value = value.strip()
                if not value:
                    raise BusinessRuleError("A descrição não pode ser vazia.")
            setattr(transaction, field, value)
        self.db.commit()
        self.db.refresh(transaction)
        return transaction

    def delete(self, user_id: UUID, transaction_id: UUID) -> None:
        transaction = self.get(user_id, transaction_id)
        self.repo.delete(transaction)
        self.db.commit()
