from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, TokenResponse
from app.schemas.user import PasswordChange, UserCreate, UserRead, UserUpdate
from app.services.category_service import CategoryService

# Hash fixo usado para equalizar o tempo de resposta quando o e-mail não existe
# (evita enumeração de usuários por timing).
_DUMMY_HASH = hash_password("dummy-password-for-timing-1")


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def register(self, data: UserCreate) -> TokenResponse:
        if self.users.get_by_email(data.email):
            raise ConflictError("Já existe uma conta com este e-mail.")
        user = self.users.add(
            User(name=data.name, email=data.email, hashed_password=hash_password(data.password))
        )
        CategoryService(self.db).create_defaults(user.id)
        self.db.commit()
        self.db.refresh(user)
        return self._token_for(user)

    def login(self, data: LoginRequest) -> TokenResponse:
        user = self.users.get_by_email(data.email)
        if user is None:
            verify_password(data.password, _DUMMY_HASH)
            raise UnauthorizedError("E-mail ou senha incorretos.")
        if not verify_password(data.password, user.hashed_password):
            raise UnauthorizedError("E-mail ou senha incorretos.")
        if not user.is_active:
            raise UnauthorizedError("Conta desativada.")
        return self._token_for(user)

    def update_profile(self, user: User, data: UserUpdate) -> User:
        user.name = data.name.strip()
        self.db.commit()
        self.db.refresh(user)
        return user

    def change_password(self, user: User, data: PasswordChange) -> None:
        if not verify_password(data.current_password, user.hashed_password):
            raise UnauthorizedError("Senha atual incorreta.")
        user.hashed_password = hash_password(data.new_password)
        self.db.commit()

    def delete_account(self, user: User) -> None:
        self.db.delete(user)
        self.db.commit()

    @staticmethod
    def _token_for(user: User) -> TokenResponse:
        token, expires_in = create_access_token(user.id)
        return TokenResponse(access_token=token, expires_in=expires_in, user=UserRead.model_validate(user))
