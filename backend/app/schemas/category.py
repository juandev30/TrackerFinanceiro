from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from app.models.enums import TransactionType
from app.schemas.common import ORMModel

HEX_COLOR = r"^#[0-9a-fA-F]{6}$"


class CategoryBase(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    color: str = Field(default="#71717a", pattern=HEX_COLOR)
    icon: str = Field(default="tag", min_length=1, max_length=40, pattern=r"^[a-z0-9-]+$")

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("O nome não pode ser vazio.")
        return value


class CategoryCreate(CategoryBase):
    type: TransactionType


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=60)
    color: str | None = Field(default=None, pattern=HEX_COLOR)
    icon: str | None = Field(default=None, min_length=1, max_length=40, pattern=r"^[a-z0-9-]+$")

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        value = value.strip()
        if not value:
            raise ValueError("O nome não pode ser vazio.")
        return value


class CategoryRead(ORMModel):
    id: UUID
    name: str
    type: TransactionType
    color: str
    icon: str


class CategoryWithUsage(CategoryRead):
    transaction_count: int
