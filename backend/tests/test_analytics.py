from tests.conftest import API


def _seed(create_tx):
    # Fevereiro
    create_tx(5000, "2026-02-01", type_="income", category="Salário")
    create_tx(1500, "2026-02-05", category="Moradia")
    create_tx(400, "2026-02-12", category="Alimentação")
    # Março
    create_tx(5000, "2026-03-01", type_="income", category="Salário")
    create_tx(500, "2026-03-02", type_="income", category="Investimentos")
    create_tx(1500, "2026-03-05", category="Moradia")
    create_tx(900, "2026-03-12", category="Alimentação")
    create_tx(100, "2026-03-20", category="Transporte")


def test_dashboard_summary(client, auth, create_tx):
    _seed(create_tx)
    d = client.get(f"{API}/dashboard", params={"month": "2026-03"}, headers=auth["headers"]).json()

    assert d["total_balance"] == 10500 - 4400
    assert d["income"] == {"current": 5500, "previous": 5000, "change": 500, "change_pct": 10.0}
    assert d["expense"]["current"] == 2500 and d["expense"]["previous"] == 1900
    assert d["savings"]["current"] == 3000
    assert d["savings_rate"] == round(3000 / 5500 * 100, 1)

    assert len(d["monthly_series"]) == 6
    march = d["monthly_series"][-1]
    assert march["month"] == "2026-03" and march["label"] == "mar/26"
    assert march["cumulative_balance"] == 6100

    cats = d["expenses_by_category"]
    assert cats[0]["name"] == "Moradia" and cats[0]["percentage"] == 60.0
    assert sum(c["total"] for c in cats) == 2500
    assert len(d["recent_transactions"]) == 8


def test_dashboard_empty_user(client, auth):
    d = client.get(f"{API}/dashboard", params={"month": "2026-03"}, headers=auth["headers"]).json()
    assert d["total_balance"] == 0
    assert d["income"]["change_pct"] is None
    assert d["savings_rate"] is None
    assert d["expenses_by_category"] == []


def test_invalid_month_param(client, auth):
    assert client.get(f"{API}/dashboard", params={"month": "2026-13"}, headers=auth["headers"]).status_code == 422
    assert client.get(f"{API}/dashboard", params={"month": "março"}, headers=auth["headers"]).status_code == 422


def test_monthly_report(client, auth, create_tx):
    _seed(create_tx)
    r = client.get(f"{API}/reports/monthly", params={"month": "2026-03"}, headers=auth["headers"]).json()
    assert r["total_income"] == 5500
    assert r["total_expense"] == 2500
    assert r["balance"] == 3000
    assert r["top_expense_category"]["name"] == "Moradia"
    assert r["largest_expense"]["amount"] == 1500
    assert r["transaction_count"] == 5
    assert r["comparison"]["expense"]["change_pct"] == round((2500 - 1900) / 1900 * 100, 1)
    assert len(r["daily_evolution"]) == 31
    assert r["daily_evolution"][-1]["cumulative_balance"] == 6100
    food = next(c for c in r["category_comparison"] if c["name"] == "Alimentação")
    assert food["previous"] == 400 and food["change_pct"] == 125.0


def test_evolution_report(client, auth, create_tx):
    _seed(create_tx)
    r = client.get(f"{API}/reports/evolution", params={"month": "2026-03", "months": 3}, headers=auth["headers"]).json()
    assert [m["month"] for m in r["months"]] == ["2026-01", "2026-02", "2026-03"]
    assert r["average_income"] == 5250
    assert r["best_month"]["month"] == "2026-02"  # saldo 3100 vs 3000


def test_export_csv(client, auth, create_tx):
    _seed(create_tx)
    create_tx(10, "2026-03-21", description="=HYPERLINK(\"http://evil\")")
    response = client.get(
        f"{API}/reports/monthly/export", params={"month": "2026-03", "format": "csv"}, headers=auth["headers"]
    )
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "fintrack-relatorio-2026-03.csv" in response.headers["content-disposition"]
    text = response.content.decode("utf-8-sig")
    assert "Total de receitas;5500,00" in text
    assert "'=HYPERLINK" in text  # proteção contra formula injection


def test_export_pdf(client, auth, create_tx):
    _seed(create_tx)
    create_tx(10, "2026-03-21", description="<b>tag & símbolos</b>")
    response = client.get(
        f"{API}/reports/monthly/export", params={"month": "2026-03", "format": "pdf"}, headers=auth["headers"]
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF")


def test_export_invalid_format(client, auth):
    response = client.get(f"{API}/reports/monthly/export", params={"format": "xls"}, headers=auth["headers"])
    assert response.status_code == 422
