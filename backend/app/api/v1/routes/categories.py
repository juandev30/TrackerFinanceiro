from uuid import UUID

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.models import TransactionType
from app.schemas.category import CategoryCreate, CategoryUpdate, CategoryWithUsage
from app.services.category_service import CategoryService

router = APIRouter(prefix="/categories", tags=["Categorias"])


@router.get("", response_model=list[CategoryWithUsage], summary="Listar categorias")
def list_categories(
    user: CurrentUser,
    db: DbSession,
    type: TransactionType | None = Query(default=None, description="Filtrar por tipo"),
) -> list[CategoryWithUsage]:
    return CategoryService(db).list(user.id, type)


@router.post(
    "",
    response_model=CategoryWithUsage,
    status_code=status.HTTP_201_CREATED,
    summary="Criar categoria",
    responses={409: {"description": "Nome já utilizado para este tipo"}},
)
def create_category(data: CategoryCreate, user: CurrentUser, db: DbSession) -> CategoryWithUsage:
    return CategoryService(db).create(user.id, data)


@router.patch("/{category_id}", response_model=CategoryWithUsage, summary="Editar categoria")
def update_category(
    category_id: UUID, data: CategoryUpdate, user: CurrentUser, db: DbSession
) -> CategoryWithUsage:
    return CategoryService(db).update(user.id, category_id, data)


@router.delete(
    "/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Excluir categoria",
    description=(
        "Se a categoria tiver transações vinculadas, informe `reassign_to` com o id de outra "
        "categoria do mesmo tipo: as transações são movidas para ela antes da exclusão. "
        "Sem `reassign_to`, a API responde 409 com `transaction_count`."
    ),
    responses={409: {"description": "Categoria possui transações vinculadas"}},
)
def delete_category(
    category_id: UUID,
    user: CurrentUser,
    db: DbSession,
    reassign_to: UUID | None = Query(default=None, description="Categoria que receberá as transações"),
) -> Response:
    CategoryService(db).delete(user.id, category_id, reassign_to)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
