from tests.conftest import API


def _kinds(response) -> list[str]:
    return [i["kind"] for i in response["insights"]]


def test_no_data_returns_insufficient_data_only(client, auth):
    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    assert _kinds(r) == ["insufficient_data"]
    assert r["generated_from"]["transactions"] == 0


def test_top_category_and_savings(client, auth, create_tx):
    create_tx(4000, "2026-03-01", type_="income", category="Salário")
    create_tx(1200, "2026-03-05", category="Moradia")
    create_tx(300, "2026-03-06", category="Lazer")
    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    kinds = _kinds(r)
    assert "top_category" in kinds
    top = next(i for i in r["insights"] if i["kind"] == "top_category")
    assert "Moradia" in top["title"]
    assert top["data"]["categories"][0]["percentage"] == 80.0

    savings = next(i for i in r["insights"] if i["kind"] == "savings_rate")
    assert savings["severity"] == "positive"  # 62,5% de poupança

    tip = next(i for i in r["insights"] if i["kind"] == "saving_tip")
    assert tip["data"]["monthly_saving"] == 120.0


def test_spending_increase_alert(client, auth, create_tx):
    for month in ("2026-01", "2026-02"):
        create_tx(3000, f"{month}-01", type_="income", category="Salário")
        create_tx(1000, f"{month}-10", category="Alimentação")
    create_tx(3000, "2026-03-01", type_="income", category="Salário")
    create_tx(1800, "2026-03-10", category="Alimentação")

    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    increase = next(i for i in r["insights"] if i["kind"] == "spending_increase")
    assert increase["severity"] == "danger"  # +80%
    assert increase["data"]["average"] == 1000.0

    cat = next(i for i in r["insights"] if i["kind"] == "category_increase")
    assert cat["data"]["category"] == "Alimentação" and cat["data"]["change_pct"] == 80.0


def test_spending_decrease_is_positive(client, auth, create_tx):
    create_tx(2000, "2026-02-10", category="Alimentação")
    create_tx(1000, "2026-03-10", category="Alimentação")
    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    assert "spending_decrease" in _kinds(r)


def test_negative_savings_and_no_income(client, auth, create_tx):
    create_tx(1000, "2026-03-01", type_="income", category="Salário")
    create_tx(1500, "2026-03-05", category="Moradia")
    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    savings = next(i for i in r["insights"] if i["kind"] == "savings_rate")
    assert savings["severity"] == "danger"

    r2 = client.get(f"{API}/insights", params={"month": "2026-04"}, headers=auth["headers"]).json()
    # abril não tem transações: nenhuma análise inventada
    assert _kinds(r2) == ["insufficient_data"]


def test_recurring_expenses_detected(client, auth, create_tx):
    for month in ("2026-01", "2026-02", "2026-03"):
        create_tx(39.9, f"{month}-15", category="Lazer", description="Netflix")
        create_tx(120, f"{month}-10", category="Tecnologia", description="Internet fibra")
    create_tx(50, "2026-03-11", category="Lazer", description="Cinema")
    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    rec = next(i for i in r["insights"] if i["kind"] == "recurring")
    descriptions = {item["description"] for item in rec["data"]["items"]}
    assert descriptions == {"Netflix", "Internet fibra"}


def test_weekday_pattern(client, auth, create_tx):
    # 12 despesas todas em sextas-feiras de março/2026 (6, 13, 20, 27)
    for day in ("06", "13", "20", "27"):
        for _ in range(3):
            create_tx(50, f"2026-03-{day}", category="Lazer", description="Bar")
    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    pattern = next(i for i in r["insights"] if i["kind"] == "pattern")
    assert "sextas-feiras" in pattern["title"]
    assert pattern["data"]["share"] == 100.0


def test_small_expenses_tip(client, auth, create_tx):
    for i in range(6):
        create_tx(20, f"2026-03-{i + 1:02d}", description=f"Café {i}")
    create_tx(200, "2026-03-15", category="Moradia")
    r = client.get(f"{API}/insights", params={"month": "2026-03"}, headers=auth["headers"]).json()
    tips = [i for i in r["insights"] if i["kind"] == "saving_tip"]
    assert any("Pequenos gastos" in t["title"] for t in tips)
