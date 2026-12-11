"""Inteligência financeira baseada em regras determinísticas sobre os dados reais do usuário.

Nenhum insight é gerado sem dados que o sustentem: cada regra verifica se há histórico
suficiente e, caso contrário, simplesmente não produz resultado.
"""

from __future__ import annotations

import datetime as dt
from collections import defaultdict
from decimal import Decimal
from uuid import UUID

from sqlalchemy.orm import Session

from app.repositories.transaction_repository import TransactionRepository
from app.schemas.analytics import Insight, InsightKind, InsightSeverity, InsightsResponse
from app.services.analytics_service import AnalyticsService
from app.utils.formatting import brl, pct
from app.utils.periods import WEEKDAYS_ON_PT, Month

ZERO = Decimal("0")

# Limiares das regras (documentados no README)
TOTAL_INCREASE_WARNING = 20.0  # % acima da média dos últimos 3 meses
TOTAL_INCREASE_DANGER = 50.0
TOTAL_DECREASE_POSITIVE = -15.0
CATEGORY_INCREASE_PCT = 30.0
CATEGORY_INCREASE_MIN_DIFF = Decimal("50")
SMALL_EXPENSE_LIMIT = Decimal("30")
PATTERN_WINDOW_DAYS = 90
PATTERN_MIN_EXPENSES = 10


class InsightService:
    def __init__(self, db: Session) -> None:
        self.repo = TransactionRepository(db)
        self.analytics = AnalyticsService(db)

    def generate(self, user_id: UUID, month: Month) -> InsightsResponse:
        total_count = self.repo.count(user_id)
        first_date = self.repo.first_transaction_date(user_id)
        insights: list[Insight] = []

        if total_count == 0:
            insights.append(
                Insight(
                    kind=InsightKind.INSUFFICIENT_DATA,
                    severity=InsightSeverity.INFO,
                    title="Ainda não há dados para analisar",
                    message="Cadastre suas receitas e despesas para receber análises e sugestões personalizadas.",
                )
            )
            return InsightsResponse(
                month=month.key, generated_from={"transactions": 0, "months_with_data": 0}, insights=insights
            )

        current = self.repo.totals_by_type(user_id, month.start, month.end)
        income, expense = current["income"], current["expense"]
        expenses = self.analytics.category_totals(user_id, "expense", month)

        # Histórico: 3 meses anteriores (apenas meses com movimentação)
        history = self.analytics.monthly_series(user_id, month.shift(-1), 3)
        history_with_data = [p for p in history if p.income or p.expense]

        insights += self._top_categories(expenses, expense, month)
        insights += self._total_change(expense, history_with_data)
        insights += self._category_increases(user_id, month, expenses)
        insights += self._savings_rate(income, expense)
        insights += self._saving_tips(user_id, month, expenses)
        insights += self._weekday_patterns(user_id, month)
        insights += self._recurring(user_id, month)

        if not insights:
            insights.append(
                Insight(
                    kind=InsightKind.INSUFFICIENT_DATA,
                    severity=InsightSeverity.INFO,
                    title="Sem movimentações neste mês",
                    message=f"Não há transações em {month.long_label} para gerar análises.",
                )
            )

        months_with_data = len(history_with_data) + (1 if income or expense else 0)
        return InsightsResponse(
            month=month.key,
            generated_from={
                "transactions": total_count,
                "months_with_data": months_with_data,
                "first_transaction": first_date.isoformat() if first_date else None,
            },
            insights=insights,
        )

    # ------------------------------------------------------------------ regras
    @staticmethod
    def _top_categories(expenses, total_expense: Decimal, month: Month) -> list[Insight]:
        if not expenses or total_expense <= 0:
            return []
        top = expenses[0]
        others = ", ".join(f"{c.name} ({pct(c.percentage)})" for c in expenses[1:3])
        message = (
            f"{top.name} representa {pct(top.percentage)} das suas despesas em {month.long_label} "
            f"({brl(top.total)} em {top.count} transação(ões))."
        )
        if others:
            message += f" Em seguida vêm {others}."
        return [
            Insight(
                kind=InsightKind.TOP_CATEGORY,
                severity=InsightSeverity.INFO,
                title=f"Maior gasto do mês: {top.name}",
                message=message,
                data={
                    "categories": [
                        {"name": c.name, "total": float(c.total), "percentage": c.percentage, "color": c.color}
                        for c in expenses[:3]
                    ]
                },
            )
        ]

    @staticmethod
    def _total_change(expense: Decimal, history) -> list[Insight]:
        if not history or expense <= 0:
            return []
        average = sum((p.expense for p in history), ZERO) / len(history)
        if average <= 0:
            return []
        change = float((expense - average) / average * 100)
        data = {"current": float(expense), "average": float(round(average, 2)), "change_pct": round(change, 1),
                "months_compared": len(history)}
        base = f"a média dos últimos {len(history)} mês(es) ({brl(average)})"
        if change >= TOTAL_INCREASE_WARNING:
            severity = InsightSeverity.DANGER if change >= TOTAL_INCREASE_DANGER else InsightSeverity.WARNING
            return [
                Insight(
                    kind=InsightKind.SPENDING_INCREASE,
                    severity=severity,
                    title=f"Gastos {pct(change)} acima do normal",
                    message=f"Suas despesas neste mês somam {brl(expense)}, acima de {base}.",
                    data=data,
                )
            ]
        if change <= TOTAL_DECREASE_POSITIVE:
            return [
                Insight(
                    kind=InsightKind.SPENDING_DECREASE,
                    severity=InsightSeverity.POSITIVE,
                    title=f"Gastos {pct(abs(change))} abaixo da média",
                    message=f"Você gastou {brl(expense)} neste mês, abaixo de {base}. Bom trabalho!",
                    data=data,
                )
            ]
        return []

    def _category_increases(self, user_id: UUID, month: Month, expenses) -> list[Insight]:
        previous = {c.category_id: c for c in self.analytics.category_totals(user_id, "expense", month.shift(-1))}
        if not previous:
            return []
        results = []
        for c in expenses:
            prev = previous.get(c.category_id)
            if not prev or prev.total <= 0:
                continue
            diff = c.total - prev.total
            change = float(diff / prev.total * 100)
            if change >= CATEGORY_INCREASE_PCT and diff >= CATEGORY_INCREASE_MIN_DIFF:
                results.append(
                    Insight(
                        kind=InsightKind.CATEGORY_INCREASE,
                        severity=InsightSeverity.WARNING,
                        title=f"{c.name}: aumento de {pct(change)}",
                        message=(
                            f"Você gastou {brl(c.total)} com {c.name} neste mês, contra {brl(prev.total)} "
                            f"no mês anterior (+{brl(diff)})."
                        ),
                        data={"category": c.name, "current": float(c.total), "previous": float(prev.total),
                              "change_pct": round(change, 1)},
                    )
                )
        return sorted(results, key=lambda i: i.data["change_pct"], reverse=True)[:3]

    @staticmethod
    def _savings_rate(income: Decimal, expense: Decimal) -> list[Insight]:
        if income <= 0:
            if expense > 0:
                return [
                    Insight(
                        kind=InsightKind.SAVINGS_RATE,
                        severity=InsightSeverity.WARNING,
                        title="Nenhuma receita registrada no mês",
                        message=(
                            f"Há {brl(expense)} em despesas e nenhuma receita neste mês. "
                            "Registre suas receitas para acompanhar sua taxa de poupança."
                        ),
                    )
                ]
            return []
        rate = float((income - expense) / income * 100)
        data = {"income": float(income), "expense": float(expense), "savings_rate": round(rate, 1)}
        if rate < 0:
            return [
                Insight(
                    kind=InsightKind.SAVINGS_RATE,
                    severity=InsightSeverity.DANGER,
                    title="Você gastou mais do que ganhou",
                    message=(
                        f"As despesas superaram as receitas em {brl(expense - income)} neste mês. "
                        "Revise os gastos das maiores categorias para equilibrar o orçamento."
                    ),
                    data=data,
                )
            ]
        if rate < 10:
            target = income * Decimal("0.10")
            return [
                Insight(
                    kind=InsightKind.SAVINGS_RATE,
                    severity=InsightSeverity.WARNING,
                    title=f"Taxa de poupança baixa: {pct(rate)}",
                    message=(
                        f"Você está poupando {brl(income - expense)} de {brl(income)}. "
                        f"Para chegar a 10%, seria preciso poupar {brl(target)} por mês."
                    ),
                    data=data,
                )
            ]
        if rate >= 20:
            return [
                Insight(
                    kind=InsightKind.SAVINGS_RATE,
                    severity=InsightSeverity.POSITIVE,
                    title=f"Ótima taxa de poupança: {pct(rate)}",
                    message=f"Você poupou {brl(income - expense)} neste mês. Continue assim!",
                    data=data,
                )
            ]
        return []

    def _saving_tips(self, user_id: UUID, month: Month, expenses) -> list[Insight]:
        tips: list[Insight] = []
        if expenses:
            top = expenses[0]
            monthly = (top.total * Decimal("0.10")).quantize(Decimal("0.01"))
            if monthly >= 1:
                tips.append(
                    Insight(
                        kind=InsightKind.SAVING_TIP,
                        severity=InsightSeverity.INFO,
                        title=f"Reduza 10% em {top.name}",
                        message=(
                            f"Cortar 10% dos gastos com {top.name} economizaria cerca de {brl(monthly)} por mês "
                            f"({brl(monthly * 12)} em um ano), mantendo o padrão atual."
                        ),
                        data={"category": top.name, "monthly_saving": float(monthly), "yearly_saving": float(monthly * 12)},
                    )
                )

        rows = self.repo.expense_rows(user_id, month.start, month.end)
        total = sum((a for _, _, a in rows), ZERO)
        small = [a for _, _, a in rows if a <= SMALL_EXPENSE_LIMIT]
        small_total = sum(small, ZERO)
        if total > 0 and len(small) >= 5 and small_total / total >= Decimal("0.15"):
            share = float(small_total / total * 100)
            tips.append(
                Insight(
                    kind=InsightKind.SAVING_TIP,
                    severity=InsightSeverity.INFO,
                    title="Pequenos gastos somam bastante",
                    message=(
                        f"{len(small)} despesas de até {brl(SMALL_EXPENSE_LIMIT)} somaram {brl(small_total)} "
                        f"({pct(share)} das despesas do mês). Gastos pequenos e frequentes são bons candidatos a corte."
                    ),
                    data={"count": len(small), "total": float(small_total), "share": round(share, 1)},
                )
            )
        return tips

    def _weekday_patterns(self, user_id: UUID, month: Month) -> list[Insight]:
        end = month.end
        start = end - dt.timedelta(days=PATTERN_WINDOW_DAYS - 1)
        rows = self.repo.expense_rows(user_id, start, end)
        if len(rows) < PATTERN_MIN_EXPENSES:
            return []
        totals: dict[int, Decimal] = defaultdict(lambda: ZERO)
        for day, _, amount in rows:
            totals[day.weekday()] += amount
        grand = sum(totals.values(), ZERO)
        if grand <= 0:
            return []
        insights = []
        top_day, top_total = max(totals.items(), key=lambda kv: kv[1])
        share = float(top_total / grand * 100)
        if share >= 20:  # 1/7 ≈ 14,3% seria distribuição uniforme
            insights.append(
                Insight(
                    kind=InsightKind.PATTERN,
                    severity=InsightSeverity.INFO,
                    title=f"Você gasta mais {WEEKDAYS_ON_PT[top_day]}",
                    message=(
                        f"Nos últimos {PATTERN_WINDOW_DAYS} dias, {pct(share)} das suas despesas "
                        f"({brl(top_total)}) aconteceram {WEEKDAYS_ON_PT[top_day]}."
                    ),
                    data={"weekday": top_day, "share": round(share, 1),
                          "by_weekday": [float(totals.get(i, ZERO)) for i in range(7)]},
                )
            )
        weekend = totals.get(5, ZERO) + totals.get(6, ZERO)
        weekend_share = float(weekend / grand * 100)
        if weekend_share >= 40:
            insights.append(
                Insight(
                    kind=InsightKind.PATTERN,
                    severity=InsightSeverity.INFO,
                    title="Fins de semana concentram seus gastos",
                    message=(
                        f"Sábados e domingos respondem por {pct(weekend_share)} das despesas dos últimos "
                        f"{PATTERN_WINDOW_DAYS} dias ({brl(weekend)})."
                    ),
                    data={"weekend_share": round(weekend_share, 1)},
                )
            )
        return insights

    def _recurring(self, user_id: UUID, month: Month) -> list[Insight]:
        months = [month, month.shift(-1), month.shift(-2)]
        rows = self.repo.expense_rows(user_id, months[-1].start, month.end)
        seen: dict[str, dict[str, Decimal]] = defaultdict(dict)
        names: dict[str, str] = {}
        for day, description, amount in rows:
            key = " ".join(description.lower().split())
            names.setdefault(key, description.strip())
            month_key = f"{day.year:04d}-{day.month:02d}"
            seen[key][month_key] = seen[key].get(month_key, ZERO) + amount
        required = {m.key for m in months}
        recurring = [
            (names[key], sum(per_month.values(), ZERO) / len(per_month))
            for key, per_month in seen.items()
            if required.issubset(per_month.keys())
        ]
        if not recurring:
            return []
        recurring.sort(key=lambda item: item[1], reverse=True)
        monthly_total = sum((avg for _, avg in recurring), ZERO)
        listed = ", ".join(f"{name} (~{brl(avg)})" for name, avg in recurring[:5])
        return [
            Insight(
                kind=InsightKind.RECURRING,
                severity=InsightSeverity.INFO,
                title=f"{len(recurring)} despesa(s) recorrente(s) identificada(s)",
                message=(
                    f"Estas despesas aparecem nos últimos 3 meses: {listed}. Juntas somam cerca de "
                    f"{brl(monthly_total)} por mês — revise assinaturas e contratos que não usa mais."
                ),
                data={
                    "items": [{"description": n, "average": float(round(a, 2))} for n, a in recurring[:10]],
                    "monthly_total": float(round(monthly_total, 2)),
                },
            )
        ]
