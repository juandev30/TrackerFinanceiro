from __future__ import annotations

import datetime as dt
import math
from decimal import ROUND_HALF_UP, Decimal
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError, NotFoundError
from app.models import FinancialGoal
from app.repositories.goal_repository import GoalRepository
from app.schemas.goal import (
    GoalContribution,
    GoalCreate,
    GoalRead,
    GoalsOverview,
    GoalStatus,
    GoalUpdate,
)

ZERO = Decimal("0")


def build_goal_read(goal: FinancialGoal, today: dt.date | None = None) -> GoalRead:
    """Calcula os campos derivados (progresso, status, valor mensal necessário)."""
    today = today or dt.date.today()
    target = Decimal(goal.target_amount)
    current = Decimal(goal.current_amount)
    remaining = max(target - current, ZERO)
    progress = float(min(current / target * 100, Decimal(100))) if target > 0 else 0.0

    days_remaining: int | None = None
    monthly_required: Decimal | None = None
    if current >= target:
        status = GoalStatus.COMPLETED
    elif goal.deadline and goal.deadline < today:
        status = GoalStatus.OVERDUE
    else:
        status = GoalStatus.IN_PROGRESS

    if goal.deadline:
        days_remaining = (goal.deadline - today).days
        if status == GoalStatus.IN_PROGRESS:
            months_left = max(1, math.ceil(days_remaining / 30.44)) if days_remaining > 0 else 1
            monthly_required = (remaining / months_left).quantize(Decimal("0.01"), ROUND_HALF_UP)

    return GoalRead(
        id=goal.id,
        name=goal.name,
        description=goal.description,
        target_amount=target,
        current_amount=current,
        remaining_amount=remaining,
        deadline=goal.deadline,
        progress=round(progress, 1),
        status=status,
        days_remaining=days_remaining,
        monthly_required=monthly_required,
        created_at=goal.created_at,
        updated_at=goal.updated_at,
    )


class GoalService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = GoalRepository(db)

    def overview(self, user_id: UUID, status: GoalStatus | None = None) -> GoalsOverview:
        all_goals = [build_goal_read(g) for g in self.repo.list(user_id)]
        total_target = sum((g.target_amount for g in all_goals), ZERO)
        total_saved = sum((min(g.current_amount, g.target_amount) for g in all_goals), ZERO)
        filtered = [g for g in all_goals if status is None or g.status == status]
        return GoalsOverview(
            total=len(all_goals),
            completed=sum(1 for g in all_goals if g.status == GoalStatus.COMPLETED),
            in_progress=sum(1 for g in all_goals if g.status == GoalStatus.IN_PROGRESS),
            overdue=sum(1 for g in all_goals if g.status == GoalStatus.OVERDUE),
            total_target=total_target,
            total_saved=total_saved,
            overall_progress=round(float(total_saved / total_target * 100), 1) if total_target else 0.0,
            goals=filtered,
        )

    def _get(self, user_id: UUID, goal_id: UUID) -> FinancialGoal:
        goal = self.repo.get(user_id, goal_id)
        if goal is None:
            raise NotFoundError("Meta não encontrada.")
        return goal

    def get(self, user_id: UUID, goal_id: UUID) -> GoalRead:
        return build_goal_read(self._get(user_id, goal_id))

    def create(self, user_id: UUID, data: GoalCreate) -> GoalRead:
        goal = self.repo.add(FinancialGoal(user_id=user_id, **data.model_dump()))
        self.db.commit()
        return build_goal_read(goal)

    def update(self, user_id: UUID, goal_id: UUID, data: GoalUpdate) -> GoalRead:
        goal = self._get(user_id, goal_id)
        changes = data.model_dump(exclude_unset=True)
        for required in ("name", "target_amount", "current_amount"):
            if required in changes and changes[required] is None:
                raise BusinessRuleError(f"O campo '{required}' não pode ser nulo.")
        if "name" in changes:
            changes["name"] = changes["name"].strip()
            if not changes["name"]:
                raise BusinessRuleError("O nome não pode ser vazio.")
        for field, value in changes.items():
            setattr(goal, field, value)
        self.db.commit()
        self.db.refresh(goal)
        return build_goal_read(goal)

    def contribute(self, user_id: UUID, goal_id: UUID, data: GoalContribution) -> GoalRead:
        goal = self._get(user_id, goal_id)
        new_amount = Decimal(goal.current_amount) + data.amount
        if new_amount < 0:
            raise BusinessRuleError("A retirada é maior que o valor economizado na meta.")
        goal.current_amount = new_amount
        self.db.commit()
        self.db.refresh(goal)
        return build_goal_read(goal)

    def delete(self, user_id: UUID, goal_id: UUID) -> None:
        self.repo.delete(self._get(user_id, goal_id))
        self.db.commit()
