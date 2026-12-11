from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Response, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.common import Page
from app.schemas.transaction import (
    TransactionCreate,
    TransactionFilters,
    TransactionRead,
    TransactionSummary,
    TransactionUpdate,
)
from app.services.transaction_service import TransactionService

router = APIRouter(prefix="/transactions", tags=["Transações"])

Filters = Annotated[TransactionFilters, Query()]


@router.get(
    "",
    response_model=Page[TransactionRead],
    summary="Listar transações",
    description="Lista paginada com filtros por período, categoria, tipo, faixa de valor e busca textual.",
)
def list_transactions(
    user: CurrentUser,
    db: DbSession,
    filters: Filters,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> Page[TransactionRead]:
    return TransactionService(db).list(user.id, filters, page, page_size)


@router.get(
    "/summary",
    response_model=TransactionSummary,
    summary="Totais das transações filtradas",
)
def summarize_transactions(user: CurrentUser, db: DbSession, filters: Filters) -> TransactionSummary:
    return TransactionService(db).summary(user.id, filters)


@router.post("", response_model=TransactionRead, status_code=status.HTTP_201_CREATED, summary="Criar transação")
def create_transaction(data: TransactionCreate, user: CurrentUser, db: DbSession) -> TransactionRead:
    return TransactionRead.model_validate(TransactionService(db).create(user.id, data))


@router.get("/{transaction_id}", response_model=TransactionRead, summary="Detalhar transação")
def get_transaction(transaction_id: UUID, user: CurrentUser, db: DbSession) -> TransactionRead:
    return TransactionRead.model_validate(TransactionService(db).get(user.id, transaction_id))


@router.patch("/{transaction_id}", response_model=TransactionRead, summary="Editar transação")
def update_transaction(
    transaction_id: UUID, data: TransactionUpdate, user: CurrentUser, db: DbSession
) -> TransactionRead:
    return TransactionRead.model_validate(TransactionService(db).update(user.id, transaction_id, data))


@router.delete("/{transaction_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Excluir transação")
def delete_transaction(transaction_id: UUID, user: CurrentUser, db: DbSession) -> Response:
    TransactionService(db).delete(user.id, transaction_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
