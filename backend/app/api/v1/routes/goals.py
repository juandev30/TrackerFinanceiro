from uuid import UUID

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.goal import GoalContribution, GoalCreate, GoalRead, GoalsOverview, GoalStatus, GoalUpdate
from app.services.goal_service import GoalService

router = APIRouter(prefix="/goals", tags=["Metas"])


@router.get(
    "",
    response_model=GoalsOverview,
    summary="Listar metas",
    description="Retorna as metas com progresso calculado e um resumo (concluídas, em andamento, atrasadas).",
)
def list_goals(
    user: CurrentUser,
    db: DbSession,
    status_filter: GoalStatus | None = Query(default=None, alias="status"),
) -> GoalsOverview:
    return GoalService(db).overview(user.id, status_filter)


@router.post("", response_model=GoalRead, status_code=status.HTTP_201_CREATED, summary="Criar meta")
def create_goal(data: GoalCreate, user: CurrentUser, db: DbSession) -> GoalRead:
    return GoalService(db).create(user.id, data)


@router.get("/{goal_id}", response_model=GoalRead, summary="Detalhar meta")
def get_goal(goal_id: UUID, user: CurrentUser, db: DbSession) -> GoalRead:
    return GoalService(db).get(user.id, goal_id)


@router.patch("/{goal_id}", response_model=GoalRead, summary="Editar meta")
def update_goal(goal_id: UUID, data: GoalUpdate, user: CurrentUser, db: DbSession) -> GoalRead:
    return GoalService(db).update(user.id, goal_id, data)


@router.post(
    "/{goal_id}/contributions",
    response_model=GoalRead,
    summary="Registrar aporte ou retirada",
    description="Valor positivo soma ao economizado; negativo registra uma retirada.",
)
def contribute(goal_id: UUID, data: GoalContribution, user: CurrentUser, db: DbSession) -> GoalRead:
    return GoalService(db).contribute(user.id, goal_id, data)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Excluir meta")
def delete_goal(goal_id: UUID, user: CurrentUser, db: DbSession) -> Response:
    GoalService(db).delete(user.id, goal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
