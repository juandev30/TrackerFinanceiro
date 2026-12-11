"""Testes unitários de utilitários e regras puras."""

import datetime as dt
from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.schemas.goal import GoalStatus
from app.services.goal_service import build_goal_read
from app.utils.formatting import brl
from app.utils.periods import Month, pct_change


def test_month_parse_and_shift():
    m = Month.parse("2026-01")
    assert m.start == dt.date(2026, 1, 1) and m.end == dt.date(2026, 1, 31)
    assert m.shift(-1).key == "2025-12"
    assert m.shift(13).key == "2027-02"
    assert Month.parse("2024-02").end == dt.date(2024, 2, 29)


@pytest.mark.parametrize("value", ["2026-13", "2026-00", "abc", "2026"])
def test_month_parse_invalid(value):
    with pytest.raises(ValueError):
        Month.parse(value)


def test_pct_change():
    assert pct_change(150, 100) == 50.0
    assert pct_change(50, 100) == -50.0
    assert pct_change(10, 0) is None


def test_brl_format():
    assert brl(Decimal("1234.5")) == "R$ 1.234,50"
    assert brl(Decimal("-1000000")) == "-R$ 1.000.000,00"
    assert brl(0) == "R$ 0,00"


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("postgres://u:p@host/db?sslmode=require", "postgresql+psycopg://u:p@host/db?sslmode=require"),
        ("postgresql://u:p@host:5432/db", "postgresql+psycopg://u:p@host:5432/db"),
        ("postgresql+psycopg://u:p@host/db", "postgresql+psycopg://u:p@host/db"),
        ("sqlite://", "sqlite://"),
    ],
)
def test_database_url_normalized_for_providers(raw, expected):
    from app.core.config import Settings

    assert Settings(DATABASE_URL=raw).DATABASE_URL == expected


def test_cors_origins_trailing_slash_removed():
    from app.core.config import Settings

    s = Settings(CORS_ORIGINS="https://app.vercel.app/, http://localhost:5173")
    assert s.CORS_ORIGINS == ["https://app.vercel.app", "http://localhost:5173"]


def _goal(**kw):
    now = dt.datetime.now(dt.UTC)
    base = dict(
        id=uuid4(), name="Meta", description=None, target_amount=Decimal("1200"), current_amount=Decimal("0"),
        deadline=None, created_at=now, updated_at=now,
    )
    base.update(kw)
    return SimpleNamespace(**base)


def test_goal_monthly_required():
    today = dt.date(2026, 1, 1)
    g = build_goal_read(_goal(deadline=dt.date(2026, 12, 31)), today=today)
    assert g.status == GoalStatus.IN_PROGRESS
    assert g.days_remaining == 364
    assert g.monthly_required == Decimal("100.00")  # 1200 em 12 meses


def test_goal_progress_capped_at_100():
    g = build_goal_read(_goal(current_amount=Decimal("5000")))
    assert g.progress == 100.0 and g.remaining_amount == 0 and g.status == GoalStatus.COMPLETED
