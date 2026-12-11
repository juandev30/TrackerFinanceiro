from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError, ConflictError, NotFoundError
from app.models import Category, TransactionType
from app.repositories.category_repository import CategoryRepository
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryWithUsage

# Categorias criadas para todo novo usuário (editáveis/excluíveis).
DEFAULT_CATEGORIES: list[tuple[str, TransactionType, str, str]] = [
    ("Alimentação", TransactionType.EXPENSE, "#e76624", "utensils"),
    ("Transporte", TransactionType.EXPENSE, "#338ced", "car"),
    ("Moradia", TransactionType.EXPENSE, "#9887ef", "home"),
    ("Educação", TransactionType.EXPENSE, "#00a888", "graduation-cap"),
    ("Saúde", TransactionType.EXPENSE, "#e24d8b", "heart-pulse"),
    ("Lazer", TransactionType.EXPENSE, "#d28e05", "gamepad-2"),
    ("Tecnologia", TransactionType.EXPENSE, "#eb6263", "laptop"),
    ("Outros", TransactionType.EXPENSE, "#71717a", "tag"),
    ("Salário", TransactionType.INCOME, "#0aac23", "briefcase"),
    ("Investimentos", TransactionType.INCOME, "#338ced", "trending-up"),
    ("Outros", TransactionType.INCOME, "#71717a", "tag"),
]


class CategoryService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = CategoryRepository(db)

    def create_defaults(self, user_id: UUID) -> None:
        self.repo.add_many(
            [
                Category(user_id=user_id, name=name, type=type_.value, color=color, icon=icon)
                for name, type_, color, icon in DEFAULT_CATEGORIES
            ]
        )

    def list(self, user_id: UUID, type_: TransactionType | None = None) -> list[CategoryWithUsage]:
        rows = self.repo.list(user_id, type_.value if type_ else None)
        return [
            CategoryWithUsage(
                id=c.id, name=c.name, type=c.type, color=c.color, icon=c.icon, transaction_count=count
            )
            for c, count in rows
        ]

    def get(self, user_id: UUID, category_id: UUID) -> Category:
        category = self.repo.get(user_id, category_id)
        if category is None:
            raise NotFoundError("Categoria não encontrada.")
        return category

    def create(self, user_id: UUID, data: CategoryCreate) -> CategoryWithUsage:
        if self.repo.get_by_name(user_id, data.name, data.type.value):
            raise ConflictError("Já existe uma categoria com este nome para este tipo.")
        category = self.repo.add(
            Category(user_id=user_id, name=data.name, type=data.type.value, color=data.color, icon=data.icon)
        )
        self.db.commit()
        return CategoryWithUsage.model_validate({**_as_dict(category), "transaction_count": 0})

    def update(self, user_id: UUID, category_id: UUID, data: CategoryUpdate) -> CategoryWithUsage:
        category = self.get(user_id, category_id)
        changes = data.model_dump(exclude_unset=True, exclude_none=True)
        if "name" in changes:
            existing = self.repo.get_by_name(user_id, changes["name"], category.type)
            if existing and existing.id != category.id:
                raise ConflictError("Já existe uma categoria com este nome para este tipo.")
        for field, value in changes.items():
            setattr(category, field, value)
        self.db.commit()
        count = self.repo.count_transactions(user_id, category.id)
        return CategoryWithUsage.model_validate({**_as_dict(category), "transaction_count": count})

    def delete(self, user_id: UUID, category_id: UUID, reassign_to: UUID | None = None) -> int:
        """Exclui a categoria. Se houver transações vinculadas, exige uma categoria de destino
        do mesmo tipo, para onde elas são movidas. Retorna quantas transações foram movidas."""
        category = self.get(user_id, category_id)
        linked = self.repo.count_transactions(user_id, category.id)
        moved = 0
        if linked:
            if reassign_to is None:
                raise ConflictError(
                    f"Esta categoria possui {linked} transação(ões) vinculada(s). "
                    "Escolha uma categoria de destino para elas antes de excluir.",
                    extra={"transaction_count": linked},
                )
            if reassign_to == category.id:
                raise BusinessRuleError("A categoria de destino deve ser diferente da excluída.")
            target = self.get(user_id, reassign_to)
            if target.type != category.type:
                raise BusinessRuleError("A categoria de destino deve ser do mesmo tipo.")
            moved = self.repo.reassign_transactions(user_id, category.id, target.id)
        self.repo.delete(category)
        self.db.commit()
        return moved


def _as_dict(category: Category) -> dict:
    return {
        "id": category.id,
        "name": category.name,
        "type": category.type,
        "color": category.color,
        "icon": category.icon,
    }
