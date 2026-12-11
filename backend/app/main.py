import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import engine
from app.core.exceptions import register_exception_handlers

logging.basicConfig(level=logging.DEBUG if settings.DEBUG else logging.INFO)

DEFAULT_SECRET = "change-me-in-production-use-a-long-random-string"


def create_app() -> FastAPI:
    if settings.is_production and settings.SECRET_KEY == DEFAULT_SECRET:
        raise RuntimeError("Defina SECRET_KEY no ambiente de produção.")

    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description=(
            "API do **FinTrack**, sistema de controle financeiro pessoal.\n\n"
            "Autentique-se em `POST /api/v1/auth/login` e use o botão **Authorize** com o token retornado."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["Content-Disposition"],
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    @app.get("/health", tags=["Infra"], summary="Health check")
    def health() -> dict:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ok"}

    return app


app = create_app()
