from fastapi import APIRouter

from app.api.v1.routes import auth, categories, goals, transactions, users
from app.api.v1.routes.analytics import dashboard_router, insights_router, reports_router

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(categories.router)
api_router.include_router(transactions.router)
api_router.include_router(goals.router)
api_router.include_router(dashboard_router)
api_router.include_router(reports_router)
api_router.include_router(insights_router)
