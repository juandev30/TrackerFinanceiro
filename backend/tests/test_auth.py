from tests.conftest import API


def test_register_returns_token_and_creates_default_categories(client):
    response = client.post(
        f"{API}/auth/register",
        json={"name": "Ana", "email": "Ana@Example.com", "password": "Senha1234"},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "ana@example.com"  # normalizado
    assert "hashed_password" not in body["user"]

    headers = {"Authorization": f"Bearer {body['access_token']}"}
    categories = client.get(f"{API}/categories", headers=headers).json()
    names = {c["name"] for c in categories}
    assert {"Alimentação", "Transporte", "Moradia", "Salário", "Investimentos", "Outros"} <= names


def test_register_duplicate_email_conflict(client, register):
    register(email="dup@example.com")
    response = client.post(
        f"{API}/auth/register", json={"name": "Outro", "email": "DUP@example.com", "password": "Senha1234"}
    )
    assert response.status_code == 409


def test_register_rejects_weak_password(client):
    response = client.post(f"{API}/auth/register", json={"name": "Ana", "email": "a@a.com", "password": "abcdefgh"})
    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"


def test_register_rejects_invalid_email(client):
    response = client.post(f"{API}/auth/register", json={"name": "Ana", "email": "nope", "password": "Senha1234"})
    assert response.status_code == 422


def test_login_success_and_me(client, register):
    register(email="login@example.com", password="Senha1234")
    response = client.post(f"{API}/auth/login", json={"email": "login@example.com", "password": "Senha1234"})
    assert response.status_code == 200
    token = response.json()["access_token"]
    me = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "login@example.com"


def test_login_wrong_password(client, register):
    register(email="x@example.com")
    response = client.post(f"{API}/auth/login", json={"email": "x@example.com", "password": "Errada123"})
    assert response.status_code == 401
    assert response.json()["detail"] == "E-mail ou senha incorretos."


def test_login_unknown_email_same_message(client):
    response = client.post(f"{API}/auth/login", json={"email": "ghost@example.com", "password": "Senha1234"})
    assert response.status_code == 401
    assert response.json()["detail"] == "E-mail ou senha incorretos."


def test_protected_routes_require_token(client):
    for path in ("/auth/me", "/transactions", "/categories", "/goals", "/dashboard", "/insights"):
        assert client.get(f"{API}{path}").status_code == 401


def test_invalid_token_rejected(client):
    response = client.get(f"{API}/auth/me", headers={"Authorization": "Bearer invalid.token.here"})
    assert response.status_code == 401


def test_expired_token_rejected(client, auth):
    from uuid import UUID

    from app.core.security import create_access_token

    token, _ = create_access_token(UUID(auth["user"]["id"]), expires_minutes=-1)
    response = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


def test_password_is_hashed(db_session, register):
    from app.models import User

    register(email="hash@example.com", password="Senha1234")
    user = db_session.query(User).filter_by(email="hash@example.com").one()
    assert user.hashed_password != "Senha1234"
    assert user.hashed_password.startswith("$2")


def test_update_profile_and_change_password(client, auth):
    response = client.patch(f"{API}/users/me", json={"name": "Novo Nome"}, headers=auth["headers"])
    assert response.status_code == 200
    assert response.json()["name"] == "Novo Nome"

    wrong = client.post(
        f"{API}/users/me/password",
        json={"current_password": "Errada123", "new_password": "NovaSenha1"},
        headers=auth["headers"],
    )
    assert wrong.status_code == 401

    ok = client.post(
        f"{API}/users/me/password",
        json={"current_password": "Senha1234", "new_password": "NovaSenha1"},
        headers=auth["headers"],
    )
    assert ok.status_code == 204
    login = client.post(f"{API}/auth/login", json={"email": auth["user"]["email"], "password": "NovaSenha1"})
    assert login.status_code == 200


def test_delete_account_removes_data(client, auth, create_tx):
    create_tx(10, "2026-01-05")
    assert client.delete(f"{API}/users/me", headers=auth["headers"]).status_code == 204
    assert client.get(f"{API}/auth/me", headers=auth["headers"]).status_code == 401
