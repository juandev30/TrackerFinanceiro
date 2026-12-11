from typing import Literal

from fastapi import APIRouter, Query, Response

from app.api.deps import CurrentUser, DbSession, ReferenceMonth
from app.schemas.analytics import DashboardSummary, EvolutionReport, InsightsResponse, MonthlyReport
from app.services.analytics_service import AnalyticsService
from app.services.export_service import ExportService
from app.services.insight_service import InsightService

dashboard_router = APIRouter(prefix="/dashboard", tags=["Dashboard"])
reports_router = APIRouter(prefix="/reports", tags=["Relatórios"])
insights_router = APIRouter(prefix="/insights", tags=["Inteligência financeira"])


@dashboard_router.get(
    "",
    response_model=DashboardSummary,
    summary="Resumo do dashboard",
    description=(
        "Saldo total, receitas/despesas/economia do mês com comparação ao mês anterior, "
        "série dos últimos 6 meses, despesas por categoria e últimas transações."
    ),
)
def dashboard(user: CurrentUser, db: DbSession, month: ReferenceMonth) -> DashboardSummary:
    return AnalyticsService(db).dashboard(user.id, month)


@reports_router.get("/monthly", response_model=MonthlyReport, summary="Relatório mensal")
def monthly_report(user: CurrentUser, db: DbSession, month: ReferenceMonth) -> MonthlyReport:
    return AnalyticsService(db).monthly_report(user.id, month)


@reports_router.get("/evolution", response_model=EvolutionReport, summary="Evolução financeira")
def evolution(
    user: CurrentUser,
    db: DbSession,
    month: ReferenceMonth,
    months: int = Query(default=12, ge=2, le=36, description="Quantidade de meses até o mês de referência"),
) -> EvolutionReport:
    return AnalyticsService(db).evolution(user.id, month, months)


@reports_router.get(
    "/monthly/export",
    summary="Exportar relatório mensal",
    response_class=Response,
    responses={
        200: {
            "content": {"text/csv": {}, "application/pdf": {}},
            "description": "Arquivo do relatório",
        }
    },
)
def export_monthly(
    user: CurrentUser,
    db: DbSession,
    month: ReferenceMonth,
    format: Literal["csv", "pdf"] = Query(default="pdf"),
) -> Response:
    service = ExportService(db)
    filename = f"fintrack-relatorio-{month.key}.{format}"
    if format == "csv":
        content, media_type = service.monthly_csv(user.id, month), "text/csv; charset=utf-8"
    else:
        content, media_type = service.monthly_pdf(user, month), "application/pdf"
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@insights_router.get(
    "",
    response_model=InsightsResponse,
    summary="Insights financeiros",
    description="Alertas, padrões e sugestões calculados exclusivamente a partir dos dados do usuário.",
)
def insights(user: CurrentUser, db: DbSession, month: ReferenceMonth) -> InsightsResponse:
    return InsightService(db).generate(user.id, month)
