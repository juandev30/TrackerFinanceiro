import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

logger = logging.getLogger("fintrack")


class AppError(Exception):
    """Erro de domínio. Convertido em resposta HTTP pelo handler global."""

    status_code: int = status.HTTP_400_BAD_REQUEST
    code: str = "bad_request"

    def __init__(self, message: str, *, extra: dict | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.extra = extra or {}


class NotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    code = "not_found"


class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT
    code = "conflict"


class UnauthorizedError(AppError):
    status_code = status.HTTP_401_UNAUTHORIZED
    code = "unauthorized"


class BusinessRuleError(AppError):
    status_code = 422
    code = "business_rule"


def translate_validation_error(err: dict) -> str:
    """Converte erros do Pydantic em mensagens em português."""
    kind = err.get("type", "")
    ctx = err.get("ctx") or {}
    msg = str(err.get("msg", ""))
    if kind == "value_error":
        if "email" in msg.lower():
            return "E-mail inválido."
        return msg.removeprefix("Value error, ")
    messages = {
        "missing": "Campo obrigatório.",
        "string_too_short": f"Deve ter ao menos {ctx.get('min_length')} caractere(s).",
        "string_too_long": f"Deve ter no máximo {ctx.get('max_length')} caracteres.",
        "greater_than": f"Deve ser maior que {ctx.get('gt')}.",
        "greater_than_equal": f"Deve ser maior ou igual a {ctx.get('ge')}.",
        "less_than_equal": f"Deve ser menor ou igual a {ctx.get('le')}.",
        "decimal_max_places": "Use no máximo 2 casas decimais.",
        "decimal_max_digits": "Valor muito alto.",
        "decimal_parsing": "Valor numérico inválido.",
        "int_parsing": "Número inteiro inválido.",
        "uuid_parsing": "Identificador inválido.",
        "date_parsing": "Data inválida.",
        "date_from_datetime_parsing": "Data inválida.",
        "enum": "Valor inválido.",
        "literal_error": "Valor inválido.",
        "string_pattern_mismatch": "Formato inválido.",
    }
    return messages.get(kind, msg)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
        headers = {"WWW-Authenticate": "Bearer"} if isinstance(exc, UnauthorizedError) else None
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.message, "code": exc.code, **exc.extra},
            headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors = [
            {
                "field": ".".join(str(part) for part in err["loc"] if part not in ("body", "query")),
                "message": translate_validation_error(err),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=422,
            content={"detail": "Dados inválidos.", "code": "validation_error", "errors": errors},
        )

    @app.exception_handler(IntegrityError)
    async def integrity_error_handler(_: Request, exc: IntegrityError) -> JSONResponse:
        logger.warning("Integrity error: %s", exc.orig)
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": "A operação viola uma restrição de integridade.", "code": "integrity_error"},
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(_: Request, exc: Exception) -> JSONResponse:
        # Nunca vaza stack trace para o cliente; o detalhe vai para o log.
        logger.exception("Unhandled error: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Erro interno do servidor.", "code": "internal_error"},
        )
