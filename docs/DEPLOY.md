# Deploy gratuito — Neon + Vercel (sem cartão de crédito)

Arquitetura em produção:

```
Navegador ──▶ Vercel: frontend (React estático)
                 │  HTTPS + JWT
                 ▼
              Vercel: backend (FastAPI serverless, backend/app/main.py) ──SSL──▶ Neon (PostgreSQL)
```

São **dois projetos na Vercel** apontando para o mesmo repositório (um com Root Directory
`backend`, outro com `frontend`) e **um banco no Neon**. Nenhum dos dois pede cartão.

> Os planos gratuitos mudam com o tempo: confira os limites atuais em cada serviço.

Ordem: **banco → migrations → backend → frontend → liberar o CORS no backend**.

---

## 1. Banco de dados — Neon

1. Crie uma conta em https://neon.tech (pode entrar com o GitHub).
2. Crie o projeto `fintrack`, região **AWS US East** (Ohio ou N. Virginia — as funções da Vercel
   rodam por padrão em Washington, D.C., `iad1`, perto das duas).
3. Em **Connect**, copie as duas connection strings:
   - **Pooled** (tem `-pooler` no host) → usada pelo backend na Vercel;
   - **Direct** (sem `-pooler`) → usada só para rodar as migrations.

Elas contêm a senha do banco: não publique nem cole em chats. Se vazar, use
**Roles → neondb_owner → Reset password** no Neon.

## 2. Criar as tabelas (migrations)

Na Vercel o backend não roda `alembic upgrade head` ao subir, então as migrations são
aplicadas uma vez a partir da sua máquina:

```powershell
cd backend
Copy-Item .env.example .env       # e coloque em DATABASE_URL a connection string DIRETA
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
.\.venv\Scripts\alembic upgrade head
```

Repita `alembic upgrade head` sempre que uma nova migration for criada. O arquivo `.env` é
ignorado pelo Git.

## 3. Backend — Vercel

1. Crie uma conta em https://vercel.com entrando com o GitHub.
2. **Add New → Project** → importe o repositório.
3. Configure:
   | Campo | Valor |
   |---|---|
   | Project Name | `fintrack-api` |
   | **Root Directory** | `backend` |
   | Framework Preset | Other |
4. **Environment Variables**:
   | Variável | Valor |
   |---|---|
   | `DATABASE_URL` | connection string **pooled** do Neon |
   | `SECRET_KEY` | chave aleatória: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
   | `ENVIRONMENT` | `production` |
   | `CORS_ORIGINS` | por enquanto `http://localhost:5173` (trocada no passo 5) |
5. **Deploy**. Teste a URL recebida (ex.: `https://fintrack-api.vercel.app`):
   - `/health` → `{"status":"ok"}`
   - `/docs` → Swagger

O `backend/vercel.json` usa o preset FastAPI da Vercel, que serve o `app` de `app/main.py`.
As dependências vêm do `requirements.txt` (não crie `pyproject.toml` no backend: a Vercel passaria a usá-lo).
A Vercel define `VERCEL=1`, e com isso o backend usa conexões sem pool local
(`NullPool`), adequadas a funções serverless com o pooler do Neon.

## 4. Frontend — Vercel

1. **Add New → Project** → importe o **mesmo** repositório de novo.
2. Configure:
   | Campo | Valor |
   |---|---|
   | Project Name | `fintrack` (vira `fintrack.vercel.app`, se estiver livre) |
   | **Root Directory** | `frontend` |
   | Framework Preset | Vite |
   | Variável `VITE_API_URL` | URL do backend + `/api/v1`, ex.: `https://fintrack-api.vercel.app/api/v1` |
3. **Deploy**.

O `frontend/vercel.json` configura as rotas da SPA, cabeçalhos de segurança e cache.
`VITE_API_URL` é embutida no build: se mudar, faça **Redeploy**.

## 5. Liberar o frontend no backend (CORS)

No projeto `fintrack-api` → **Settings → Environment Variables**, edite `CORS_ORIGINS` para a
URL do frontend, sem barra no final (pode incluir o local também):

```
https://fintrack.vercel.app,http://localhost:5173
```

Depois vá em **Deployments → ⋯ → Redeploy** para aplicar.

## 6. Testar

Abra a URL do frontend, crie uma conta e cadastre uma transação.

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| Erro de **CORS** no console (F12) | `CORS_ORIGINS` sem a URL exata do frontend | Ajuste e faça Redeploy do backend |
| Requisições vão para `fintrack.vercel.app/api/v1` e voltam 404 | `VITE_API_URL` ausente no build | Defina no projeto do frontend e Redeploy |
| `relation "users" does not exist` | Migrations não aplicadas | Rode o passo 2 |
| Backend responde 500 em tudo | `DATABASE_URL` ou `SECRET_KEY` ausente/errada | Veja **Logs** do projeto na Vercel |
| "Defina SECRET_KEY" nos logs | `SECRET_KEY` padrão com `ENVIRONMENT=production` | Defina uma chave própria |

## Deploys seguintes

Cada `git push` na `main` gera novos deploys automáticos dos dois projetos.

---

## Alternativa: backend no Render (Docker)

O repositório também tem `render.yaml` para rodar o backend como container no Render
(**New → Blueprint**, ou **New → Web Service** com Language *Docker* e Root Directory
`backend`). O Render pode exigir cartão para verificação, e no plano grátis o serviço "dorme"
após ~15 min sem uso (primeiro acesso leva ~1 min). Nesse modo o container roda as migrations
sozinho ao iniciar e usa a connection string **direta** do Neon.
