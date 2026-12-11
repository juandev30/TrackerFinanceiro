"""Ponto de entrada da função serverless na Vercel.

A Vercel executa arquivos Python dentro de `api/` e procura a variável `app` (ASGI).
Todas as rotas são reescritas para cá pelo `vercel.json`, e o FastAPI recebe o caminho
original (/api/v1/..., /docs, /health).
"""

import sys
from pathlib import Path

# Garante que o pacote `app` (em backend/app) seja importável, qualquer que seja o
# diretório de trabalho que a plataforma use.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app  # noqa: E402

__all__ = ["app"]
