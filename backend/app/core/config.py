from functools import lru_cache
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    """Configuração da aplicação, lida de variáveis de ambiente / arquivo .env."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "FinTrack API"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "postgresql+psycopg://fintrack:fintrack@localhost:5432/fintrack"

    SECRET_KEY: str = Field(default="change-me-in-production-use-a-long-random-string", min_length=32)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    BCRYPT_ROUNDS: int = Field(default=12, ge=4, le=16)

    CORS_ORIGINS: Annotated[list[str], NoDecode] = ["http://localhost:5173", "http://localhost:3000"]

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: object) -> object:
        # Provedores (Neon, Render, Supabase...) entregam "postgres://" ou "postgresql://";
        # o SQLAlchemy precisa do driver explícito (psycopg 3).
        if isinstance(value, str):
            value = value.strip()
            for prefix in ("postgres://", "postgresql://"):
                if value.startswith(prefix):
                    return "postgresql+psycopg://" + value[len(prefix):]
        return value

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        # Permite CORS_ORIGINS="http://a.com,http://b.com" no .env
        if isinstance(value, str) and not value.strip().startswith("["):
            value = [origin.strip() for origin in value.split(",") if origin.strip()]
        if isinstance(value, list):
            # "https://app.vercel.app/" e "https://app.vercel.app" são a mesma origem
            return [str(origin).rstrip("/") for origin in value]
        return value

    # A Vercel define VERCEL=1 nas funções; SERVERLESS=true força o modo em outros provedores.
    VERCEL: bool = False
    SERVERLESS: bool = False

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"

    @property
    def is_serverless(self) -> bool:
        return self.VERCEL or self.SERVERLESS


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
