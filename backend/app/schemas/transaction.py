import datetime as dt
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.enums import TransactionType
from app.schemas.category import CategoryRead
from app.schemas.common import Money, ORMModel, PositiveMoney


def _clean_text(value: str | None) -> str | None:
    if value is None:
        return None
    value = value.strip()
    return value or None


class TransactionBase(BaseModel):
    type: TransactionType
    description: str = Field(min_length=1, max_length=160)
    amount: PositiveMoney
    date: dt.date
    category_id: UUID
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("description")
    @classmethod
    def strip_description(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("A descrição não pode ser vazia.")
        return value

    _notes = field_validator("notes")(_clean_text)


class TransactionCreate(TransactionBase):
    pass


class TransactionUpdate(BaseModel):
    type: TransactionType | None = None
    description: str | None = Field(default=None, min_length=1, max_length=160)
    amount: PositiveMoney | None = None
    date: dt.date | None = None
    category_id: UUID | None = None
    notes: str | None = Field(default=None, max_length=1000)

    _notes = field_validator("notes")(_clean_text)

    @model_validator(mode="after")
    def at_least_one_field(self) -> "TransactionUpdate":
        if not self.model_fields_set:
            raise ValueError("Informe ao menos um campo para atualizar.")
        return self


class TransactionRead(ORMModel):
    id: UUID
    type: TransactionType
    description: str
    amount: Money
    date: dt.date
    notes: str | None
    category: CategoryRead
    created_at: dt.datetime
    updated_at: dt.datetime


class SortField(StrEnum):
    DATE = "date"
    AMOUNT = "amount"
    DESCRIPTION = "description"


class SortOrder(StrEnum):
    ASC = "asc"
    DESC = "desc"


class TransactionFilters(BaseModel):
    """Filtros aceitos na listagem (todos opcionais)."""

    type: TransactionType | None = None
    category_id: UUID | None = None
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    search: str | None = Field(default=None, max_length=100)
    min_amount: PositiveMoney | None = None
    max_amount: PositiveMoney | None = None
    sort_by: SortField = SortField.DATE
    order: SortOrder = SortOrder.DESC

    @model_validator(mode="after")
    def check_ranges(self) -> "TransactionFilters":
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("A data inicial deve ser anterior à data final.")
        if self.min_amount and self.max_amount and self.min_amount > self.max_amount:
            raise ValueError("O valor mínimo deve ser menor que o máximo.")
        return self


class TransactionSummary(BaseModel):
    total_income: Money
    total_expense: Money
    balance: Money
    count: int
