# FinTrack — Controle Financeiro Inteligente

Sistema completo de controle financeiro pessoal: receitas e despesas, categorias personalizáveis,
metas, relatórios com exportação em PDF/CSV e um módulo de **inteligência financeira** que gera
alertas e sugestões a partir dos dados reais do usuário.

**Stack:** Python 3.12 · FastAPI · SQLAlchemy 2 · Pydantic v2 · Alembic · PostgreSQL 16 ·
React 19 · TypeScript · Vite · Tailwind CSS 4 · Recharts · Axios · JWT · Docker · Pytest

---

## Sumário

- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Como executar](#como-executar)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [API — endpoints](#api--endpoints)
- [Inteligência financeira](#inteligência-financeira)
- [Segurança](#segurança)
- [Testes](#testes)
- [Decisões técnicas](#decisões-técnicas)

## Funcionalidades

| Módulo | O que faz |
|---|---|
| **Autenticação** | Cadastro, login com JWT, perfil, troca de senha, exclusão de conta (remove todos os dados) |
| **Dashboard** | Saldo total, receitas/despesas/economia do mês com variação vs. mês anterior, taxa de poupança, gráfico receitas x despesas (6 meses), despesas por categoria, últimas transações e principais insights |
| **Transações** | Criar, editar e excluir receitas/despesas com descrição, valor, data, categoria e observações. Filtros por período, tipo e categoria, busca textual, ordenação, paginação e totais do filtro |
| **Categorias** | Categorias padrão criadas no cadastro (Alimentação, Transporte, Moradia, Educação, Saúde, Lazer, Tecnologia, Salário, Investimentos, Outros), totalmente editáveis. Cor e ícone personalizáveis. Excluir uma categoria com transações exige escolher para onde movê-las |
| **Metas** | Valor desejado, valor economizado, prazo, progresso em %, quanto guardar por mês, status (em andamento / concluída / prazo vencido), aportes e retiradas |
| **Relatórios** | Totais do mês, saldo, taxa de poupança, categoria com maior gasto, maior despesa, média diária, comparação por categoria com o mês anterior, saldo acumulado diário, evolução de 6/12/24 meses, exportação **PDF** e **CSV** |
| **Insights** | Alertas de aumento de gastos, maiores categorias, sugestões de economia, padrões por dia da semana e despesas recorrentes |
| **Interface** | Tema escuro por padrão (com tema claro), responsiva (desktop, tablet e celular), skeletons de carregamento, estados vazios, toasts, modais acessíveis |

Nenhum dado é fictício: todos os números e gráficos vêm do banco do usuário. Sem dados, a interface
mostra estados vazios em vez de valores inventados.

## Arquitetura

Documento completo: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

```
React (SPA) ──Axios + JWT──▶ FastAPI ──SQLAlchemy──▶ PostgreSQL
              /api/v1         Rotas → Services → Repositories → Models
```

- **Rotas** (controllers) só lidam com HTTP; **services** concentram as regras de negócio;
  **repositories** fazem o acesso a dados e **sempre** filtram por `user_id`.
- O frontend fala com `/api/v1` na mesma origem: em desenvolvimento o Vite faz proxy para o
  backend; no Docker, o nginx. Assim o CORS fica restrito às origens configuradas.
- O esquema do banco é versionado com Alembic (`backend/alembic/versions`).

### Modelo de dados

```
users ──< categories ──< transactions
  │                         ▲
  └──────────< transactions ┘
  └──< financial_goals
```

| Tabela | Destaques |
|---|---|
| `users` | `id UUID`, `email` único e indexado, `hashed_password` (bcrypt) |
| `categories` | FK `user_id` (CASCADE), `UNIQUE(user_id, name, type)`, `CHECK type` |
| `transactions` | FK `user_id` (CASCADE), FK `category_id` (**RESTRICT**), `amount NUMERIC(14,2) CHECK > 0`, índices `(user_id, date)`, `(user_id, category_id)`, `(user_id, type, date)` |
| `financial_goals` | FK `user_id` (CASCADE), `target_amount > 0`, `current_amount >= 0` |

## Estrutura de pastas

```
.
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py              # autenticação (JWT), sessão do banco, mês de referência
│   │   │   └── v1/
│   │   │       ├── router.py
│   │   │       └── routes/          # auth, users, categories, transactions, goals, analytics
│   │   ├── core/                    # config (.env), database, security (bcrypt/JWT), exceptions
│   │   ├── models/                  # User, Category, Transaction, FinancialGoal
│   │   ├── schemas/                 # contratos Pydantic de entrada/saída
│   │   ├── repositories/            # consultas SQLAlchemy escopadas por usuário
│   │   ├── services/                # regras de negócio, analytics, insights, exportação
│   │   ├── utils/                   # períodos (mês), formatação BRL
│   │   └── main.py                  # app FastAPI, CORS, headers de segurança
│   ├── alembic/                     # migrations
│   ├── tests/                       # pytest (73 testes)
│   ├── Dockerfile
│   ├── requirements.txt / requirements-dev.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/                  # design system: Button, Form, Modal, Card, MonthPicker…
│   │   │   ├── layout/              # AppLayout (sidebar + menu mobile), PageHeader, Logo
│   │   │   ├── charts/              # IncomeExpenseChart, CategoryDonut, BalanceChart
│   │   │   ├── dashboard/ insights/ transactions/
│   │   ├── contexts/                # Auth, Theme, Toast
│   │   ├── hooks/                   # useApi, useCategories, useDebounce, useAuth…
│   │   ├── pages/                   # Dashboard, Transações, Categorias, Metas, Relatórios…
│   │   ├── routes/                  # rotas protegidas / públicas
│   │   ├── services/                # Axios + um módulo por recurso da API
│   │   ├── types/                   # tipos espelhando os schemas da API
│   │   └── utils/                   # formatação (BRL, datas), validação
│   ├── Dockerfile + nginx.conf
│   └── .env.example
├── docs/ARCHITECTURE.md
├── .github/workflows/ci.yml         # testes (SQLite e PostgreSQL) + build do frontend
├── docs/DEPLOY.md                # deploy gratuito (Neon + Vercel; alternativa Render)
├── render.yaml                   # alternativa: backend em container no Render
├── docker-compose.yml
└── .env.example
```

## Como executar

### Opção 1 — Docker Compose (recomendado)

Pré-requisito: Docker com Docker Compose.

```bash
cp .env.example .env
# edite .env e defina SECRET_KEY (e a senha do Postgres)
docker compose up --build
```

| Serviço | URL |
|---|---|
| Aplicação | http://localhost:3000 |
| API | http://localhost:8000/api/v1 |
| Swagger | http://localhost:8000/docs |
| ReDoc | http://localhost:8000/redoc |

As migrations rodam automaticamente na subida do backend. Os dados ficam no volume
`postgres_data` e persistem entre reinicializações.

### Opção 2 — Execução local (desenvolvimento)

Pré-requisitos: Python 3.12+, Node.js 20+ e um PostgreSQL acessível (pode ser só o serviço do
compose: `docker compose up db`).

**Backend**

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    |    Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env                 # ajuste DATABASE_URL e SECRET_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

**Frontend** (em outro terminal)

```bash
cd frontend
npm install
npm run dev                          # http://localhost:5173
```

Acesse http://localhost:5173, crie uma conta e comece a cadastrar transações.

### Opção 3 — No ar, de graça (Neon + Vercel)

Banco no **Neon** e dois projetos na **Vercel**: a API FastAPI como função serverless
(`backend/vercel.json` + `backend/api/index.py`) e o frontend estático (`frontend/vercel.json`).
Não exige cartão de crédito. Passo a passo completo em [`docs/DEPLOY.md`](docs/DEPLOY.md),
incluindo a alternativa de rodar a API em container no Render (`render.yaml`).

## Variáveis de ambiente

| Variável | Onde | Descrição |
|---|---|---|
| `DATABASE_URL` | backend | URL SQLAlchemy, ex.: `postgresql+psycopg://user:pass@host:5432/db` |
| `SECRET_KEY` | backend / compose | Chave de assinatura do JWT (mín. 32 caracteres). **Obrigatória** em produção |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | backend | Validade do token (padrão 60) |
| `BCRYPT_ROUNDS` | backend | Custo do hash (padrão 12) |
| `CORS_ORIGINS` | backend | Origens permitidas, separadas por vírgula |
| `ENVIRONMENT` | backend | `development` ou `production` (em produção a API recusa subir com a chave padrão) |
| `POSTGRES_*` | compose | Usuário, senha, banco e porta do PostgreSQL |
| `VITE_API_URL` | frontend | Opcional: URL da API se ela estiver em outro domínio |

## API — endpoints

Documentação interativa completa em **`/docs`** (Swagger) e **`/redoc`**. Todas as rotas, exceto
cadastro e login, exigem `Authorization: Bearer <token>`.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/v1/auth/register` | Cria conta + categorias padrão; retorna token |
| POST | `/api/v1/auth/login` | Autentica; retorna token |
| GET | `/api/v1/auth/me` | Usuário autenticado |
| PATCH | `/api/v1/users/me` | Atualiza nome |
| POST | `/api/v1/users/me/password` | Altera senha |
| DELETE | `/api/v1/users/me` | Exclui conta e todos os dados |
| GET | `/api/v1/categories?type=` | Lista categorias (com contagem de transações) |
| POST | `/api/v1/categories` | Cria categoria |
| PATCH | `/api/v1/categories/{id}` | Edita nome/cor/ícone |
| DELETE | `/api/v1/categories/{id}?reassign_to=` | Exclui; com transações vinculadas exige `reassign_to` (senão `409`) |
| GET | `/api/v1/transactions` | Lista paginada. Filtros: `type`, `category_id`, `start_date`, `end_date`, `search`, `min_amount`, `max_amount`, `sort_by`, `order`, `page`, `page_size` |
| GET | `/api/v1/transactions/summary` | Totais (receitas, despesas, saldo, quantidade) do mesmo filtro |
| POST | `/api/v1/transactions` | Cria transação |
| GET/PATCH/DELETE | `/api/v1/transactions/{id}` | Detalha, edita, exclui |
| GET | `/api/v1/goals?status=` | Metas com progresso + resumo |
| POST | `/api/v1/goals` | Cria meta |
| GET/PATCH/DELETE | `/api/v1/goals/{id}` | Detalha, edita, exclui |
| POST | `/api/v1/goals/{id}/contributions` | Aporte (valor positivo) ou retirada (negativo) |
| GET | `/api/v1/dashboard?month=YYYY-MM` | Dados do dashboard |
| GET | `/api/v1/reports/monthly?month=` | Relatório mensal |
| GET | `/api/v1/reports/evolution?month=&months=` | Evolução mensal (2–36 meses) |
| GET | `/api/v1/reports/monthly/export?month=&format=pdf\|csv` | Download do relatório |
| GET | `/api/v1/insights?month=` | Insights financeiros |
| GET | `/health` | Health check (inclui conexão com o banco) |

Erros seguem um formato único:

```json
{ "detail": "Dados inválidos.", "code": "validation_error", "errors": [{ "field": "amount", "message": "Deve ser maior que 0." }] }
```

## Inteligência financeira

Implementada em [`backend/app/services/insight_service.py`](backend/app/services/insight_service.py)
com regras determinísticas e auditáveis. Cada regra só produz resultado quando há dados que a
sustentem.

| Regra | Condição |
|---|---|
| Maior gasto do mês | Top 3 categorias de despesa com participação percentual |
| Gastos acima do normal | Despesa do mês ≥ 20% acima da média dos últimos 3 meses com dados (≥ 50% = alerta crítico) |
| Gastos abaixo da média | Despesa ≥ 15% abaixo da média |
| Aumento por categoria | Categoria ≥ 30% e ≥ R$ 50 acima do mês anterior |
| Taxa de poupança | Negativa → alerta; < 10% → sugestão com meta de 10%; ≥ 20% → reconhecimento |
| Sugestão de economia | Economia de 10% na maior categoria (valor mensal e anual) |
| Pequenos gastos | ≥ 5 despesas de até R$ 30 somando ≥ 15% do mês |
| Padrão semanal | Dia da semana com ≥ 20% das despesas dos últimos 90 dias (mín. 10 despesas); fim de semana com ≥ 40% |
| Despesas recorrentes | Mesma descrição presente nos últimos 3 meses (assinaturas, contas fixas) |

## Segurança

- Senhas com **bcrypt** (custo configurável); política mínima de 8 caracteres com letras e números.
- **JWT** HS256 com expiração; o frontend faz logout automático ao receber `401`.
- **Isolamento de dados**: todo repositório filtra por `user_id`; recursos de outro usuário
  respondem `404` (não revelam existência). Há testes específicos em `tests/test_isolation.py`.
- **SQL Injection**: apenas ORM/consultas parametrizadas; a busca textual escapa curingas do `LIKE`.
- **Validação** de todos os dados no backend (Pydantic), com mensagens em português.
- Login com mensagem genérica e tempo constante (evita enumeração de e-mails).
- **CORS** restrito à lista de origens; headers `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy` na API e no nginx.
- Proteção contra **CSV/Formula injection** na exportação e escape de texto no PDF.
- Erros internos nunca expõem stack trace (são registrados no log).
- Segredos em `.env` (ignorado pelo Git); a API se recusa a subir em produção com a chave padrão.
- Container do backend roda com usuário sem privilégios.

## Testes

```bash
cd backend
pytest                       # 73 testes
pytest --cov                 # com cobertura (~97%)
```

Cobrem autenticação, CRUD de transações/categorias/metas, filtros e paginação, regras de exclusão de
categoria, **isolamento entre usuários**, dashboard, relatórios, exportação PDF/CSV e cada regra de
insight. Por padrão usam SQLite em memória; para rodar contra PostgreSQL:

```bash
TEST_DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/fintrack_test pytest
```

O workflow de CI (`.github/workflows/ci.yml`) executa a suíte em SQLite **e** em PostgreSQL, valida
as migrations (upgrade/downgrade) e faz o build do frontend.

## Decisões técnicas

- **Dinheiro em `Decimal`/`NUMERIC(14,2)`**, nunca `float`. A API serializa como número com 2 casas.
- **Mês de referência enviado pelo cliente** (`?month=YYYY-MM`): o backend não presume fuso horário.
- **Tipo da transação como `VARCHAR + CHECK`** em vez de ENUM nativo: migrations mais simples.
- **Categoria x transações com `RESTRICT`**: impossível perder transações ao excluir uma categoria.
- **Paleta de categorias validada para daltonismo** (separação ΔE em deuteranopia/protanopia).
- **Code splitting** por página no frontend (`React.lazy`).
