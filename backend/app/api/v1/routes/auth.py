from fastapi import APIRouter, status

from app.api.deps import CurrentUser, DbSession
from app.schemas.auth import LoginRequest, TokenResponse
from app.schemas.user import UserCreate, UserRead
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Criar conta",
    description="Cria um usuário, suas categorias padrão e já devolve um token de acesso.",
    responses={409: {"description": "E-mail já cadastrado"}},
)
def register(data: UserCreate, db: DbSession) -> TokenResponse:
    return AuthService(db).register(data)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Entrar",
    responses={401: {"description": "Credenciais inválidas"}},
)
def login(data: LoginRequest, db: DbSession) -> TokenResponse:
    return AuthService(db).login(data)


@router.get("/me", response_model=UserRead, summary="Usuário autenticado")
def me(user: CurrentUser) -> UserRead:
    return UserRead.model_validate(user)
