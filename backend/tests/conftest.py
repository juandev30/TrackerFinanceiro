"""Fixtures de teste.

Por padrão os testes usam SQLite em memória (os modelos são portáveis), com um banco novo por teste.
Defina TEST_DATABASE_URL para rodar contra PostgreSQL.
Em produção o sistema roda sobre PostgreSQL.
"""

import os

# TEST_DATABASE_URL permite rodar a suíte contra PostgreSQL (usado no CI)
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "sqlite://")
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["BCRYPT_ROUNDS"] = "4"
os.environ["SECRET_KEY"] = "test-secret-key-with-at-least-32-characters!!"

from collections.abc import Callable, Generator  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

import app.models  # noqa: E402,F401
from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

API = "/api/v1"


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    if TEST_DATABASE_URL.startswith("sqlite"):
        engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False}, poolclass=StaticPool)
    else:
        engine = create_engine(TEST_DATABASE_URL)
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(engine)
        engine.dispose()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def register(client: TestClient) -> Callable[..., dict]:
    """Cria um usuário e devolve {'token', 'headers', 'user'}."""
    counter = {"n": 0}

    def _register(email: str | None = None, password: str = "Senha1234", name: str = "Usuário Teste") -> dict:
        counter["n"] += 1
        email = email or f"user{counter['n']}@example.com"
        response = client.post(f"{API}/auth/register", json={"name": name, "email": email, "password": password})
        assert response.status_code == 201, response.text
        body = response.json()
        return {
            "token": body["access_token"],
            "headers": {"Authorization": f"Bearer {body['access_token']}"},
            "user": body["user"],
        }

    return _register


@pytest.fixture
def auth(register) -> dict:
    return register()


@pytest.fixture
def categories(client: TestClient, auth: dict) -> dict[str, dict]:
    """Categorias padrão do usuário, indexadas por 'tipo:nome'."""
    response = client.get(f"{API}/categories", headers=auth["headers"])
    return {f"{c['type']}:{c['name']}": c for c in response.json()}


@pytest.fixture
def create_tx(client: TestClient, auth: dict, categories: dict) -> Callable[..., dict]:
    def _create(
        amount: float,
        date: str,
        type_: str = "expense",
        category: str = "Alimentação",
        description: str = "Teste",
        headers: dict | None = None,
        notes: str | None = None,
    ) -> dict:
        payload = {
            "type": type_,
            "amount": amount,
            "date": date,
            "description": description,
            "category_id": categories[f"{type_}:{category}"]["id"],
            "notes": notes,
        }
        response = client.post(f"{API}/transactions", json=payload, headers=headers or auth["headers"])
        assert response.status_code == 201, response.text
        return response.json()

    return _create
