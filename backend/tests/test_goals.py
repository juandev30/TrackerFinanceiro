import datetime as dt

from tests.conftest import API


def _future(days: int) -> str:
    return (dt.date.today() + dt.timedelta(days=days)).isoformat()


def test_create_goal_with_progress(client, auth):
    response = client.post(
        f"{API}/goals",
        json={"name": "Reserva de emergência", "target_amount": 10000, "current_amount": 2500, "deadline": _future(365)},
        headers=auth["headers"],
    )
    assert response.status_code == 201
    goal = response.json()
    assert goal["progress"] == 25.0
    assert goal["status"] == "in_progress"
    assert goal["remaining_amount"] == 7500
    assert goal["monthly_required"] > 0


def test_goal_validation(client, auth):
    assert client.post(f"{API}/goals", json={"name": "X", "target_amount": 0}, headers=auth["headers"]).status_code == 422
    assert (
        client.post(
            f"{API}/goals", json={"name": "X", "target_amount": 10, "current_amount": -1}, headers=auth["headers"]
        ).status_code
        == 422
    )


def test_completed_and_overdue_status(client, auth):
    h = auth["headers"]
    done = client.post(f"{API}/goals", json={"name": "A", "target_amount": 100, "current_amount": 150}, headers=h).json()
    assert done["status"] == "completed" and done["progress"] == 100.0

    past = (dt.date.today() - dt.timedelta(days=3)).isoformat()
    late = client.post(f"{API}/goals", json={"name": "B", "target_amount": 100, "deadline": past}, headers=h).json()
    assert late["status"] == "overdue"

    overview = client.get(f"{API}/goals", headers=h).json()
    assert overview["total"] == 2 and overview["completed"] == 1 and overview["overdue"] == 1

    only_done = client.get(f"{API}/goals", params={"status": "completed"}, headers=h).json()
    assert [g["name"] for g in only_done["goals"]] == ["A"]


def test_contributions_and_withdrawals(client, auth):
    h = auth["headers"]
    goal = client.post(f"{API}/goals", json={"name": "Viagem", "target_amount": 1000}, headers=h).json()

    r = client.post(f"{API}/goals/{goal['id']}/contributions", json={"amount": 400}, headers=h).json()
    assert r["current_amount"] == 400 and r["progress"] == 40.0

    r = client.post(f"{API}/goals/{goal['id']}/contributions", json={"amount": -100}, headers=h).json()
    assert r["current_amount"] == 300

    too_much = client.post(f"{API}/goals/{goal['id']}/contributions", json={"amount": -1000}, headers=h)
    assert too_much.status_code == 422

    r = client.post(f"{API}/goals/{goal['id']}/contributions", json={"amount": 700}, headers=h).json()
    assert r["status"] == "completed"


def test_update_and_delete_goal(client, auth):
    h = auth["headers"]
    goal = client.post(f"{API}/goals", json={"name": "Carro", "target_amount": 50000}, headers=h).json()
    updated = client.patch(f"{API}/goals/{goal['id']}", json={"target_amount": 40000}, headers=h).json()
    assert updated["target_amount"] == 40000
    assert client.delete(f"{API}/goals/{goal['id']}", headers=h).status_code == 204
    assert client.get(f"{API}/goals/{goal['id']}", headers=h).status_code == 404
