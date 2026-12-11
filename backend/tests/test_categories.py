from tests.conftest import API


def test_create_category(client, auth):
    response = client.post(
        f"{API}/categories",
        json={"name": "Pets", "type": "expense", "color": "#ff00aa", "icon": "dog"},
        headers=auth["headers"],
    )
    assert response.status_code == 201
    assert response.json()["transaction_count"] == 0


def test_duplicate_category_name_same_type_conflict(client, auth):
    response = client.post(
        f"{API}/categories", json={"name": "alimentação", "type": "expense"}, headers=auth["headers"]
    )
    assert response.status_code == 409


def test_same_name_different_type_allowed(client, auth):
    response = client.post(f"{API}/categories", json={"name": "Lazer", "type": "income"}, headers=auth["headers"])
    assert response.status_code == 201


def test_invalid_color_rejected(client, auth):
    response = client.post(
        f"{API}/categories", json={"name": "X", "type": "expense", "color": "red"}, headers=auth["headers"]
    )
    assert response.status_code == 422


def test_update_category(client, auth, categories):
    cid = categories["expense:Lazer"]["id"]
    response = client.patch(f"{API}/categories/{cid}", json={"name": "Diversão", "color": "#123456"}, headers=auth["headers"])
    assert response.status_code == 200
    assert response.json()["name"] == "Diversão"


def test_rename_to_existing_conflict(client, auth, categories):
    cid = categories["expense:Lazer"]["id"]
    response = client.patch(f"{API}/categories/{cid}", json={"name": "Saúde"}, headers=auth["headers"])
    assert response.status_code == 409


def test_delete_unused_category(client, auth, categories):
    cid = categories["expense:Lazer"]["id"]
    assert client.delete(f"{API}/categories/{cid}", headers=auth["headers"]).status_code == 204


def test_delete_category_with_transactions_requires_reassign(client, auth, categories, create_tx):
    tx = create_tx(80, "2026-03-03", category="Lazer")
    lazer = categories["expense:Lazer"]["id"]
    outros = categories["expense:Outros"]["id"]
    salario = categories["income:Salário"]["id"]

    blocked = client.delete(f"{API}/categories/{lazer}", headers=auth["headers"])
    assert blocked.status_code == 409
    assert blocked.json()["transaction_count"] == 1

    wrong_type = client.delete(f"{API}/categories/{lazer}", params={"reassign_to": salario}, headers=auth["headers"])
    assert wrong_type.status_code == 422

    ok = client.delete(f"{API}/categories/{lazer}", params={"reassign_to": outros}, headers=auth["headers"])
    assert ok.status_code == 204

    moved = client.get(f"{API}/transactions/{tx['id']}", headers=auth["headers"]).json()
    assert moved["category"]["id"] == outros


def test_category_usage_count(client, auth, create_tx):
    create_tx(10, "2026-03-03")
    create_tx(20, "2026-03-04")
    cats = client.get(f"{API}/categories", params={"type": "expense"}, headers=auth["headers"]).json()
    food = next(c for c in cats if c["name"] == "Alimentação")
    assert food["transaction_count"] == 2
    assert all(c["type"] == "expense" for c in cats)
