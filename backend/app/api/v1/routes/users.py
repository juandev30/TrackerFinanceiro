from fastapi import APIRouter, Response, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.user import PasswordChange, UserRead, UserUpdate
from app.services.auth_service import AuthService

router = APIRouter(prefix="/users", tags=["Usuário"])


@router.patch("/me", response_model=UserRead, summary="Atualizar perfil")
def update_me(data: UserUpdate, user: CurrentUser, db: DbSession) -> UserRead:
    return UserRead.model_validate(AuthService(db).update_profile(user, data))


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT, summary="Alterar senha")
def change_password(data: PasswordChange, user: CurrentUser, db: DbSession) -> Response:
    AuthService(db).change_password(user, data)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete(
    "/me",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Excluir conta",
    description="Remove o usuário e **todos** os seus dados (transações, categorias e metas).",
)
def delete_me(user: CurrentUser, db: DbSession) -> Response:
    AuthService(db).delete_account(user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
