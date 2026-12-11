from typing import Annotated

from fastapi import Depends, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import BusinessRuleError, UnauthorizedError
from app.core.security import decode_access_token
from app.models import User
from app.repositories.user_repository import UserRepository
from app.utils.periods import Month

bearer_scheme = HTTPBearer(auto_error=False, description="Token JWT obtido em /auth/login")

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Não autenticado.")
    user_id = decode_access_token(credentials.credentials)
    if user_id is None:
        raise UnauthorizedError("Token inválido ou expirado.")
    user = UserRepository(db).get(user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("Usuário não encontrado ou inativo.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_month(
    month: Annotated[
        str | None, Query(description="Mês de referência no formato YYYY-MM (padrão: mês atual)", pattern=r"^\d{4}-\d{2}$")
    ] = None,
) -> Month:
    try:
        return Month.parse(month)
    except ValueError as exc:
        raise BusinessRuleError(str(exc)) from exc


ReferenceMonth = Annotated[Month, Depends(get_month)]
