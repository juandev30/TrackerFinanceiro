from tests.conftest import API


def test_create_and_get_transaction(client, auth, create_tx):
    tx = create_tx(123.45, "2026-03-10", description="  Mercado  ", notes="semanal")
    assert tx["description"] == "Mercado"
    assert tx["amount"] == 123.45
    assert tx["category"]["name"] == "Alimentação"

    response = client.get(f"{API}/transactions/{tx['id']}", headers=auth["headers"])
    assert response.status_code == 200
    assert response.json()["notes"] == "semanal"


def test_amount_must_be_positive(client, auth, categories):
    payload = {
        "type": "expense",
        "amount": 0,
        "date": "2026-03-10",
        "description": "x",
        "category_id": categories["expense:Alimentação"]["id"],
    }
    assert client.post(f"{API}/transactions", json=payload, headers=auth["headers"]).status_code == 422
    payload["amount"] = -5
    assert client.post(f"{API}/transactions", json=payload, headers=auth["headers"]).status_code == 422


def test_amount_max_two_decimals(client, auth, categories):
    payload = {
        "type": "expense",
        "amount": 10.123,
        "date": "2026-03-10",
        "description": "x",
        "category_id": categories["expense:Alimentação"]["id"],
    }
    assert client.post(f"{API}/transactions", json=payload, headers=auth["headers"]).status_code == 422


def test_category_type_must_match(client, auth, categories):
    payload = {
        "type": "income",
        "amount": 10,
        "date": "2026-03-10",
        "description": "x",
        "category_id": categories["expense:Alimentação"]["id"],
    }
    response = client.post(f"{API}/transactions", json=payload, headers=auth["headers"])
    assert response.status_code == 422
    assert "receita" in response.json()["detail"]


def test_update_transaction(client, auth, create_tx, categories):
    tx = create_tx(50, "2026-03-10")
    response = client.patch(
        f"{API}/transactions/{tx['id']}",
        json={"amount": 75.5, "description": "Atualizado", "category_id": categories["expense:Lazer"]["id"]},
        headers=auth["headers"],
    )
    assert response.status_code == 200
    body = response.json()
    assert body["amount"] == 75.5
    assert body["description"] == "Atualizado"
    assert body["category"]["name"] == "Lazer"


def test_update_type_without_matching_category_fails(client, auth, create_tx):
    tx = create_tx(50, "2026-03-10")
    response = client.patch(f"{API}/transactions/{tx['id']}", json={"type": "income"}, headers=auth["headers"])
    assert response.status_code == 422


def test_update_requires_fields(client, auth, create_tx):
    tx = create_tx(50, "2026-03-10")
    assert client.patch(f"{API}/transactions/{tx['id']}", json={}, headers=auth["headers"]).status_code == 422


def test_delete_transaction(client, auth, create_tx):
    tx = create_tx(50, "2026-03-10")
    assert client.delete(f"{API}/transactions/{tx['id']}", headers=auth["headers"]).status_code == 204
    assert client.get(f"{API}/transactions/{tx['id']}", headers=auth["headers"]).status_code == 404


def test_list_filters_search_and_pagination(client, auth, create_tx):
    create_tx(10, "2026-01-05", description="Padaria")
    create_tx(200, "2026-02-10", description="Uber", category="Transporte")
    create_tx(5000, "2026-02-01", type_="income", category="Salário", description="Salário fevereiro")
    create_tx(35, "2026-02-20", description="Pizza", notes="com amigos")

    h = auth["headers"]
    all_items = client.get(f"{API}/transactions", headers=h).json()
    assert all_items["total"] == 4
    assert all_items["items"][0]["date"] == "2026-02-20"  # ordenado por data desc

    feb = client.get(f"{API}/transactions", params={"start_date": "2026-02-01", "end_date": "2026-02-28"}, headers=h)
    assert feb.json()["total"] == 3

    income = client.get(f"{API}/transactions", params={"type": "income"}, headers=h).json()
    assert [t["description"] for t in income["items"]] == ["Salário fevereiro"]

    search = client.get(f"{API}/transactions", params={"search": "amigos"}, headers=h).json()
    assert [t["description"] for t in search["items"]] == ["Pizza"]

    by_category_id = all_items["items"][1]["category"]["id"]  # Uber/Transporte ou outro
    by_cat = client.get(f"{API}/transactions", params={"category_id": by_category_id}, headers=h).json()
    assert all(t["category"]["id"] == by_category_id for t in by_cat["items"])

    paged = client.get(f"{API}/transactions", params={"page": 2, "page_size": 3}, headers=h).json()
    assert paged["pages"] == 2 and len(paged["items"]) == 1

    sorted_amount = client.get(f"{API}/transactions", params={"sort_by": "amount", "order": "asc"}, headers=h).json()
    assert [t["amount"] for t in sorted_amount["items"]] == [10, 35, 200, 5000]


def test_search_escapes_like_wildcards(client, auth, create_tx):
    create_tx(10, "2026-01-05", description="Normal")
    response = client.get(f"{API}/transactions", params={"search": "%"}, headers=auth["headers"])
    assert response.json()["total"] == 0


def test_invalid_date_range_rejected(client, auth):
    response = client.get(
        f"{API}/transactions", params={"start_date": "2026-03-01", "end_date": "2026-01-01"}, headers=auth["headers"]
    )
    assert response.status_code == 422


def test_summary_endpoint(client, auth, create_tx):
    create_tx(100, "2026-02-10")
    create_tx(1000, "2026-02-01", type_="income", category="Salário")
    response = client.get(f"{API}/transactions/summary", headers=auth["headers"]).json()
    assert response == {"total_income": 1000, "total_expense": 100, "balance": 900, "count": 2}
