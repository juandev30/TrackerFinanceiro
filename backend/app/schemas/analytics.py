"""Schemas de dashboard, relatórios e insights."""

import datetime as dt
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel

from app.schemas.common import Money
from app.schemas.transaction import TransactionRead


class Comparison(BaseModel):
    current: Money
    previous: Money
    change: Money  # current - previous
    change_pct: float | None  # None quando o mês anterior é zero


class CategoryTotal(BaseModel):
    category_id: UUID
    name: str
    color: str
    icon: str
    total: Money
    percentage: float
    count: int


class MonthlyPoint(BaseModel):
    month: str  # YYYY-MM
    label: str  # "jan/26"
    income: Money
    expense: Money
    balance: Money
    cumulative_balance: Money


class DashboardSummary(BaseModel):
    month: str
    total_balance: Money
    income: Comparison
    expense: Comparison
    savings: Comparison
    savings_rate: float | None
    monthly_series: list[MonthlyPoint]
    expenses_by_category: list[CategoryTotal]
    recent_transactions: list[TransactionRead]


class DailyPoint(BaseModel):
    date: dt.date
    income: Money
    expense: Money
    cumulative_balance: Money


class CategoryComparison(BaseModel):
    category_id: UUID
    name: str
    color: str
    current: Money
    previous: Money
    change_pct: float | None


class MonthlyReport(BaseModel):
    month: str
    period_start: dt.date
    period_end: dt.date
    total_income: Money
    total_expense: Money
    balance: Money
    savings_rate: float | None
    transaction_count: int
    average_daily_expense: Money
    top_expense_category: CategoryTotal | None
    largest_expense: TransactionRead | None
    expenses_by_category: list[CategoryTotal]
    income_by_category: list[CategoryTotal]
    category_comparison: list[CategoryComparison]
    comparison: dict[str, Comparison]  # income / expense / balance vs mês anterior
    daily_evolution: list[DailyPoint]


class EvolutionReport(BaseModel):
    months: list[MonthlyPoint]
    average_income: Money
    average_expense: Money
    best_month: MonthlyPoint | None
    worst_month: MonthlyPoint | None


class InsightSeverity(StrEnum):
    INFO = "info"
    POSITIVE = "positive"
    WARNING = "warning"
    DANGER = "danger"


class InsightKind(StrEnum):
    TOP_CATEGORY = "top_category"
    SPENDING_INCREASE = "spending_increase"
    SPENDING_DECREASE = "spending_decrease"
    CATEGORY_INCREASE = "category_increase"
    SAVINGS_RATE = "savings_rate"
    SAVING_TIP = "saving_tip"
    PATTERN = "pattern"
    RECURRING = "recurring"
    INSUFFICIENT_DATA = "insufficient_data"


class Insight(BaseModel):
    kind: InsightKind
    severity: InsightSeverity
    title: str
    message: str
    data: dict = {}


class InsightsResponse(BaseModel):
    month: str
    generated_from: dict  # quantidade de meses/transações usados na análise
    insights: list[Insight]
