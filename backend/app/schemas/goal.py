import datetime as dt
from decimal import Decimal
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.common import Money, ORMModel, PositiveMoney


class GoalStatus(StrEnum):
    COMPLETED = "completed"
    IN_PROGRESS = "in_progress"
    OVERDUE = "overdue"


class GoalBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    target_amount: PositiveMoney
    current_amount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=14, decimal_places=2)
    deadline: dt.date | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("O nome não pode ser vazio.")
        return value


class GoalCreate(GoalBase):
    pass


class GoalUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=500)
    target_amount: PositiveMoney | None = None
    current_amount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    deadline: dt.date | None = None

    @model_validator(mode="after")
    def at_least_one_field(self) -> "GoalUpdate":
        if not self.model_fields_set:
            raise ValueError("Informe ao menos um campo para atualizar.")
        return self


class GoalContribution(BaseModel):
    """Aporte (positivo) ou retirada (negativo) no valor economizado da meta."""

    amount: Decimal = Field(max_digits=14, decimal_places=2)

    @field_validator("amount")
    @classmethod
    def non_zero(cls, value: Decimal) -> Decimal:
        if value == 0:
            raise ValueError("O valor deve ser diferente de zero.")
        return value


class GoalRead(ORMModel):
    id: UUID
    name: str
    description: str | None
    target_amount: Money
    current_amount: Money
    remaining_amount: Money
    deadline: dt.date | None
    progress: float  # 0–100
    status: GoalStatus
    days_remaining: int | None
    monthly_required: Money | None  # quanto poupar por mês para cumprir o prazo
    created_at: dt.datetime
    updated_at: dt.datetime


class GoalsOverview(BaseModel):
    total: int
    completed: int
    in_progress: int
    overdue: int
    total_target: Money
    total_saved: Money
    overall_progress: float
    goals: list[GoalRead]
