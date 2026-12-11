# Deploy gratuito — Neon + Render + Vercel

Arquitetura em produção:

```
Navegador ──▶ Vercel (React, estático) ──HTTPS + JWT──▶ Render (FastAPI, Docker) ──SSL──▶ Neon (PostgreSQL)
```

> Os planos gratuitos mudam com o tempo: confira os limites atuais em cada serviço.
> No plano grátis do Render o backend "dorme" após ~15 min sem acesso; o primeiro acesso
> seguinte leva cerca de 1 minuto. O frontend espera até 70 s antes de mostrar erro.

A ordem importa: **banco → backend → frontend → voltar no backend para liberar o CORS**.

---

## 1. Banco de dados — Neon

1. Crie uma conta em https://neon.tech (pode entrar com o GitHub).
2. **Create project** → nome `fintrack`, região **AWS US East 2 (Ohio)** ou **US East 1 (N. Virginia)**.
   O `render.yaml` cria o backend em Ohio; se o banco estiver em Virginia, troque `region` para `virginia`; banco e API na mesma região deixam as
   consultas muito mais rápidas do que um banco no Brasil com a API nos EUA.
3. No painel do projeto, clique em **Connect** e copie a **connection string**. Ela tem o formato:
   ```
   postgresql://usuario:senha@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require
   ```
   Pode colar exatamente assim: o backend converte `postgresql://` para o driver correto sozinho.
   Se houver opção *Pooled connection*, use a conexão **sem** pooling (direta), pois as
   migrations do Alembic rodam por ela.

Guarde essa URL: ela é a `DATABASE_URL`. Ela contém a senha do banco — não a publique.

## 2. Backend — Render

1. Crie uma conta em https://render.com entrando com o GitHub e autorize o acesso ao
   repositório `TrackerFinanceiro`.
2. **New → Blueprint** → selecione o repositório. O Render lê o arquivo `render.yaml` e propõe o
   serviço `fintrack-api` (Docker, plano Free).
3. Ele vai pedir as variáveis marcadas como manuais:
   | Variável | Valor |
   |---|---|
   | `DATABASE_URL` | a connection string do Neon (passo 1) |
   | `CORS_ORIGINS` | por enquanto `http://localhost:5173` — será trocada no passo 4 |

   `SECRET_KEY` é gerada automaticamente e `ENVIRONMENT=production` já vem definida.
4. Clique em **Apply** / **Deploy**. O primeiro build leva alguns minutos. Ao subir, o container
   roda `alembic upgrade head`, criando as tabelas no Neon.
5. Copie a URL do serviço (ex.: `https://fintrack-api.onrender.com`) e teste:
   - `https://fintrack-api.onrender.com/health` → `{"status":"ok"}`
   - `https://fintrack-api.onrender.com/docs` → Swagger

> Alternativa sem Blueprint: **New → Web Service** → repositório → *Language: Docker* →
> *Root Directory:* `backend` → *Instance type:* Free → *Health check path:* `/health` → e
> adicione as variáveis `DATABASE_URL`, `SECRET_KEY` (gere com
> `python -c "import secrets; print(secrets.token_urlsafe(48))"`), `ENVIRONMENT=production`
> e `CORS_ORIGINS`.

## 3. Frontend — Vercel

1. Crie uma conta em https://vercel.com entrando com o GitHub.
2. **Add New → Project** → importe `TrackerFinanceiro`.
3. Configure:
   | Campo | Valor |
   |---|---|
   | **Root Directory** | `frontend` (clique em *Edit* e selecione a pasta) |
   | Framework Preset | Vite (detectado automaticamente) |
   | **Environment Variable** `VITE_API_URL` | `https://fintrack-api.onrender.com/api/v1` (a URL do Render + `/api/v1`) |
4. **Deploy**. Ao final você recebe a URL, ex.: `https://tracker-financeiro.vercel.app`.

O `frontend/vercel.json` já configura as rotas da SPA (recarregar `/transacoes` funciona),
cabeçalhos de segurança e cache dos assets.

> `VITE_API_URL` é embutida no build. Se mudar a URL do backend, faça **Redeploy** na Vercel.

## 4. Liberar o frontend no backend (CORS)

1. Volte ao Render → serviço `fintrack-api` → **Environment**.
2. Edite `CORS_ORIGINS` para a URL da Vercel, **sem barra no final**:
   ```
   https://tracker-financeiro.vercel.app
   ```
   Para manter o desenvolvimento local funcionando também:
   `https://tracker-financeiro.vercel.app,http://localhost:5173`
3. Salve — o Render reinicia o serviço.

## 5. Testar

Abra a URL da Vercel, crie uma conta e cadastre uma transação. Se o primeiro acesso demorar,
é o backend acordando.

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| "Não foi possível conectar ao servidor" e erro de **CORS** no console (F12) | `CORS_ORIGINS` sem a URL exata da Vercel | Ajuste no Render (passo 4), sem `/` no final |
| Requisições indo para `…vercel.app/api/v1` e voltando 404/405 | `VITE_API_URL` não definida no build | Defina na Vercel e faça Redeploy |
| Deploy do Render falha com erro de conexão ao banco | `DATABASE_URL` errada ou sem `sslmode=require` | Copie de novo a connection string do Neon |
| Render recusa subir com "Defina SECRET_KEY" | `SECRET_KEY` ausente com `ENVIRONMENT=production` | Gere/defina `SECRET_KEY` |
| Primeiro acesso demora ~1 min | Plano grátis do Render dormindo | Normal; os acessos seguintes são rápidos |

## Deploys seguintes

Com o repositório conectado, cada `git push` na branch `main` dispara um novo deploy
automático no Render e na Vercel.
