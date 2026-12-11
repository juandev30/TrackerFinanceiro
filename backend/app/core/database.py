from collections.abc import Generator

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.core.config import settings


@event.listens_for(Engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _record) -> None:  # pragma: no cover - trivial
    # SQLite (usado nos testes) não aplica FKs por padrão. No PostgreSQL isto não faz nada.
    if dbapi_connection.__class__.__module__.startswith("sqlite3"):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


class Base(DeclarativeBase):
    """Classe base de todos os modelos ORM."""


def _engine_kwargs(url: str, serverless: bool = False) -> dict:
    if url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    if serverless:
        # Em funções serverless (Vercel) cada instância vive pouco e pode congelar entre
        # requisições: não manter pool local e deixar o pooler do provedor (Neon/PgBouncer)
        # reaproveitar conexões. prepare_threshold=None desliga prepared statements
        # automáticos do psycopg, incompatíveis com PgBouncer em modo transação.
        return {"poolclass": NullPool, "connect_args": {"prepare_threshold": None}}
    return {"pool_pre_ping": True, "pool_size": 10, "max_overflow": 20}


engine = create_engine(
    settings.DATABASE_URL, **_engine_kwargs(settings.DATABASE_URL, settings.is_serverless)
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """Dependência FastAPI: abre uma sessão por requisição e garante o fechamento."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
