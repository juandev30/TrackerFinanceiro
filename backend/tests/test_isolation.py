"""Garante que um usuário nunca acessa ou altera dados de outro."""

from tests.conftest import API


def test_user_cannot_access_other_users_transactions(client, register, create_tx):
    # create_tx usa o usuário da fixture `auth`; criamos um segundo usuário "intruso"
    tx = create_tx(100, "2026-03-10", description="Privado")
    intruder = register()
    h = intruder["headers"]

    assert client.get(f"{API}/transactions/{tx['id']}", headers=h).status_code == 404
    assert client.patch(f"{API}/transactions/{tx['id']}", json={"amount": 1}, headers=h).status_code == 404
    assert client.delete(f"{API}/transactions/{tx['id']}", headers=h).status_code == 404
    assert client.get(f"{API}/transactions", headers=h).json()["total"] == 0
    assert client.get(f"{API}/dashboard", params={"month": "2026-03"}, headers=h).json()["expense"]["current"] == 0


def test_user_cannot_use_other_users_category(client, register, categories):
    intruder = register()
    payload = {
        "type": "expense",
        "amount": 10,
        "date": "2026-03-10",
        "description": "x",
        "category_id": categories["expense:Alimentação"]["id"],  # categoria do outro usuário
    }
    assert client.post(f"{API}/transactions", json=payload, headers=intruder["headers"]).status_code == 404


def test_user_cannot_modify_other_users_category_or_goal(client, auth, register, categories):
    goal = client.post(f"{API}/goals", json={"name": "Minha", "target_amount": 100}, headers=auth["headers"]).json()
    intruder = register()["headers"]
    cid = categories["expense:Lazer"]["id"]

    assert client.patch(f"{API}/categories/{cid}", json={"name": "Hack"}, headers=intruder).status_code == 404
    assert client.delete(f"{API}/categories/{cid}", headers=intruder).status_code == 404
    assert client.get(f"{API}/goals/{goal['id']}", headers=intruder).status_code == 404
    assert client.post(f"{API}/goals/{goal['id']}/contributions", json={"amount": 5}, headers=intruder).status_code == 404
    assert client.delete(f"{API}/goals/{goal['id']}", headers=intruder).status_code == 404
    assert client.get(f"{API}/goals", headers=intruder).json()["total"] == 0


def test_cannot_reassign_to_other_users_category(client, auth, register, categories, create_tx):
    create_tx(10, "2026-03-10", category="Lazer")
    other = register()
    other_cats = client.get(f"{API}/categories", headers=other["headers"]).json()
    other_outros = next(c for c in other_cats if c["name"] == "Outros" and c["type"] == "expense")
    response = client.delete(
        f"{API}/categories/{categories['expense:Lazer']['id']}",
        params={"reassign_to": other_outros["id"]},
        headers=auth["headers"],
    )
    assert response.status_code == 404
