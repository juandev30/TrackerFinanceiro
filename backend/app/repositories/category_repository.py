from __future__ import annotations

from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models import Category, Transaction


class CategoryRepository:
    """Acesso a categorias. Toda consulta é escopada pelo user_id."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self, user_id: UUID, type_: str | None = None) -> list[tuple[Category, int]]:
        count_subq = (
            select(Transaction.category_id, func.count(Transaction.id).label("cnt"))
            .where(Transaction.user_id == user_id)
            .group_by(Transaction.category_id)
            .subquery()
        )
        stmt = (
            select(Category, func.coalesce(count_subq.c.cnt, 0))
            .outerjoin(count_subq, count_subq.c.category_id == Category.id)
            .where(Category.user_id == user_id)
            .order_by(Category.type, Category.name)
        )
        if type_:
            stmt = stmt.where(Category.type == type_)
        return [(row[0], int(row[1])) for row in self.db.execute(stmt).all()]

    def get(self, user_id: UUID, category_id: UUID) -> Category | None:
        return self.db.scalar(
            select(Category).where(Category.id == category_id, Category.user_id == user_id)
        )

    def get_by_name(self, user_id: UUID, name: str, type_: str) -> Category | None:
        return self.db.scalar(
            select(Category).where(
                Category.user_id == user_id,
                func.lower(Category.name) == name.lower(),
                Category.type == type_,
            )
        )

    def count_transactions(self, user_id: UUID, category_id: UUID) -> int:
        return self.db.scalar(
            select(func.count(Transaction.id)).where(
                Transaction.user_id == user_id, Transaction.category_id == category_id
            )
        ) or 0

    def reassign_transactions(self, user_id: UUID, source_id: UUID, target_id: UUID) -> int:
        result = self.db.execute(
            update(Transaction)
            .where(Transaction.user_id == user_id, Transaction.category_id == source_id)
            .values(category_id=target_id)
        )
        return result.rowcount or 0

    def add(self, category: Category) -> Category:
        self.db.add(category)
        self.db.flush()
        return category

    def add_many(self, categories: list[Category]) -> None:
        self.db.add_all(categories)
        self.db.flush()

    def delete(self, category: Category) -> None:
        self.db.delete(category)
        self.db.flush()
