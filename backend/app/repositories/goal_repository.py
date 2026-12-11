from __future__ import annotations

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import FinancialGoal


class GoalRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(self, user_id: UUID) -> list[FinancialGoal]:
        stmt = (
            select(FinancialGoal)
            .where(FinancialGoal.user_id == user_id)
            .order_by(FinancialGoal.deadline.is_(None), FinancialGoal.deadline, FinancialGoal.created_at)
        )
        return list(self.db.scalars(stmt).all())

    def get(self, user_id: UUID, goal_id: UUID) -> FinancialGoal | None:
        return self.db.scalar(
            select(FinancialGoal).where(FinancialGoal.id == goal_id, FinancialGoal.user_id == user_id)
        )

    def add(self, goal: FinancialGoal) -> FinancialGoal:
        self.db.add(goal)
        self.db.flush()
        self.db.refresh(goal)
        return goal

    def delete(self, goal: FinancialGoal) -> None:
        self.db.delete(goal)
        self.db.flush()
