"""Cálculos de dashboard e relatórios a partir dos dados reais do usuário."""

from __future__ import annotations

import datetime as dt
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID

from sqlalchemy.orm import Session

from app.repositories.transaction_repository import TransactionRepository
from app.schemas.analytics import (
    CategoryComparison,
    CategoryTotal,
    Comparison,
    DailyPoint,
    DashboardSummary,
    EvolutionReport,
    MonthlyPoint,
    MonthlyReport,
)
from app.schemas.transaction import TransactionRead
from app.utils.periods import Month, pct_change

ZERO = Decimal("0")
CENT = Decimal("0.01")


def compare(current: Decimal, previous: Decimal) -> Comparison:
    return Comparison(
        current=current,
        previous=previous,
        change=current - previous,
        change_pct=pct_change(float(current), float(previous)),
    )


def savings_rate(income: Decimal, expense: Decimal) -> float | None:
    if income <= 0:
        return None
    return round(float((income - expense) / income * 100), 1)


class AnalyticsService:
    def __init__(self, db: Session) -> None:
        self.repo = TransactionRepository(db)

    # ------------------------------------------------------------ helpers
    def category_totals(self, user_id: UUID, type_: str, month: Month) -> list[CategoryTotal]:
        rows = self.repo.totals_by_category(user_id, type_, month.start, month.end)
        grand_total = sum((total for _, total, _ in rows), ZERO)
        return [
            CategoryTotal(
                category_id=c.id,
                name=c.name,
                color=c.color,
                icon=c.icon,
                total=total,
                percentage=round(float(total / grand_total * 100), 1) if grand_total else 0.0,
                count=count,
            )
            for c, total, count in rows
        ]

    def monthly_series(self, user_id: UUID, last: Month, count: int) -> list[MonthlyPoint]:
        first = last.shift(-(count - 1))
        rows = self.repo.monthly_totals(user_id, first.start, last.end)
        by_month: dict[tuple[int, int], dict[str, Decimal]] = {}
        for year, month, type_, total in rows:
            by_month.setdefault((year, month), {"income": ZERO, "expense": ZERO})[type_] = total

        cumulative = self.repo.balance_before(user_id, first.start)
        points: list[MonthlyPoint] = []
        for i in range(count):
            m = first.shift(i)
            totals = by_month.get((m.year, m.month), {"income": ZERO, "expense": ZERO})
            balance = totals["income"] - totals["expense"]
            cumulative += balance
            points.append(
                MonthlyPoint(
                    month=m.key,
                    label=m.label,
                    income=totals["income"],
                    expense=totals["expense"],
                    balance=balance,
                    cumulative_balance=cumulative,
                )
            )
        return points

    # ---------------------------------------------------------- dashboard
    def dashboard(self, user_id: UUID, month: Month) -> DashboardSummary:
        current = self.repo.totals_by_type(user_id, month.start, month.end)
        prev_month = month.shift(-1)
        previous = self.repo.totals_by_type(user_id, prev_month.start, prev_month.end)
        all_time = self.repo.totals_by_type(user_id)

        income, expense = current["income"], current["expense"]
        p_income, p_expense = previous["income"], previous["expense"]

        return DashboardSummary(
            month=month.key,
            total_balance=all_time["income"] - all_time["expense"],
            income=compare(income, p_income),
            expense=compare(expense, p_expense),
            savings=compare(income - expense, p_income - p_expense),
            savings_rate=savings_rate(income, expense),
            monthly_series=self.monthly_series(user_id, month, 6),
            expenses_by_category=self.category_totals(user_id, "expense", month),
            recent_transactions=[TransactionRead.model_validate(t) for t in self.repo.recent(user_id, 8)],
        )

    # ------------------------------------------------------------ reports
    def monthly_report(self, user_id: UUID, month: Month) -> MonthlyReport:
        prev_month = month.shift(-1)
        current = self.repo.totals_by_type(user_id, month.start, month.end)
        previous = self.repo.totals_by_type(user_id, prev_month.start, prev_month.end)
        income, expense = current["income"], current["expense"]

        expenses = self.category_totals(user_id, "expense", month)
        incomes = self.category_totals(user_id, "income", month)
        prev_expenses = {c.category_id: c for c in self.category_totals(user_id, "expense", prev_month)}

        comparison_rows: list[CategoryComparison] = []
        seen = set()
        for c in expenses:
            prev_total = prev_expenses[c.category_id].total if c.category_id in prev_expenses else ZERO
            comparison_rows.append(
                CategoryComparison(
                    category_id=c.category_id, name=c.name, color=c.color, current=c.total,
                    previous=prev_total, change_pct=pct_change(float(c.total), float(prev_total)),
                )
            )
            seen.add(c.category_id)
        for cid, p in prev_expenses.items():
            if cid not in seen:
                comparison_rows.append(
                    CategoryComparison(
                        category_id=cid, name=p.name, color=p.color, current=ZERO,
                        previous=p.total, change_pct=-100.0,
                    )
                )

        # Evolução diária com saldo acumulado (parte do saldo anterior ao mês)
        daily_rows = self.repo.daily_totals(user_id, month.start, month.end)
        per_day: dict[dt.date, dict[str, Decimal]] = {}
        for day, type_, total in daily_rows:
            per_day.setdefault(day, {"income": ZERO, "expense": ZERO})[type_] = total
        running = self.repo.balance_before(user_id, month.start)
        daily: list[DailyPoint] = []
        day = month.start
        while day <= month.end:
            totals = per_day.get(day, {"income": ZERO, "expense": ZERO})
            running += totals["income"] - totals["expense"]
            daily.append(
                DailyPoint(date=day, income=totals["income"], expense=totals["expense"], cumulative_balance=running)
            )
            day += dt.timedelta(days=1)

        # Despesa média diária considera apenas os dias decorridos (no mês corrente)
        today = dt.date.today()
        elapsed_days = today.day if month.start <= today <= month.end else month.days
        largest = self.repo.largest(user_id, "expense", month.start, month.end)
        transaction_count = sum(c.count for c in expenses) + sum(c.count for c in incomes)

        return MonthlyReport(
            month=month.key,
            period_start=month.start,
            period_end=month.end,
            total_income=income,
            total_expense=expense,
            balance=income - expense,
            savings_rate=savings_rate(income, expense),
            transaction_count=transaction_count,
            average_daily_expense=(expense / elapsed_days).quantize(CENT, ROUND_HALF_UP),
            top_expense_category=expenses[0] if expenses else None,
            largest_expense=TransactionRead.model_validate(largest) if largest else None,
            expenses_by_category=expenses,
            income_by_category=incomes,
            category_comparison=comparison_rows,
            comparison={
                "income": compare(income, previous["income"]),
                "expense": compare(expense, previous["expense"]),
                "balance": compare(income - expense, previous["income"] - previous["expense"]),
            },
            daily_evolution=daily,
        )

    def evolution(self, user_id: UUID, last: Month, months: int) -> EvolutionReport:
        series = self.monthly_series(user_id, last, months)
        active = [p for p in series if p.income or p.expense]
        n = len(active) or 1
        return EvolutionReport(
            months=series,
            average_income=(sum((p.income for p in active), ZERO) / n).quantize(CENT, ROUND_HALF_UP),
            average_expense=(sum((p.expense for p in active), ZERO) / n).quantize(CENT, ROUND_HALF_UP),
            best_month=max(active, key=lambda p: p.balance) if active else None,
            worst_month=min(active, key=lambda p: p.balance) if active else None,
        )
