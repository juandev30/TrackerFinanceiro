# FinTrack — Arquitetura

## 1. Visão geral

```
┌─────────────────────────┐      HTTPS / JSON       ┌──────────────────────────┐      SQL (ORM)     ┌──────────────┐
│  Frontend (SPA)         │  ───────────────────▶   │  Backend (FastAPI)       │  ───────────────▶  │  PostgreSQL  │
│  React + TS + Vite      │   Authorization:        │  Rotas → Services →      │   SQLAlchemy 2     │  16          │
│  Tailwind · Recharts    │   Bearer <JWT>          │  Repositories → Models   │   + Alembic        │              │
│  Axios                  │  ◀───────────────────   │  Pydantic (validação)    │  ◀───────────────  │              │
└─────────────────────────┘                         └──────────────────────────┘                    └──────────────┘
         ▲  nginx (produção/docker) serve o build estático e faz proxy de /api → backend
```

* O **frontend** é uma SPA. Toda informação exibida vem da API: não existe dado mockado.
* O **backend** expõe uma API REST versionada em `/api/v1`, documentada automaticamente
  (OpenAPI/Swagger em `/docs`, ReDoc em `/redoc`).
* O **PostgreSQL** persiste tudo; o esquema é versionado pelo **Alembic**.

### Como as tecnologias se comunicam

1. O usuário faz login → `POST /api/v1/auth/login` → o backend valida a senha (bcrypt) e devolve
   um **JWT** assinado (HS256) com `sub = user_id` e expiração.
2. O frontend guarda o token e um interceptor do **Axios** o injeta em `Authorization: Bearer …`
   em toda requisição. Um interceptor de resposta trata `401` (sessão expirada → logout).
3. No backend, a dependência `get_current_user` decodifica o token, carrega o usuário e o injeta
   nas rotas. **Todo repositório recebe `user_id` e filtra por ele**, o que garante isolamento
   entre usuários (um recurso de outro usuário responde `404`, sem revelar que existe).
4. Rotas são finas: validam entrada com **Pydantic**, chamam um **service** (regras de negócio),
   que usa **repositories** (acesso a dados via SQLAlchemy, sempre parametrizado).
5. Dashboard, relatórios e insights são calculados com agregações SQL (`SUM`, `GROUP BY`) sobre os
   dados reais do usuário.

Em desenvolvimento, o Vite faz proxy de `/api` para `http://localhost:8000`; no Docker, o nginx
faz o mesmo papel. Assim o navegador fala sempre com a mesma origem, e o CORS fica restrito à
lista de origens configurada em `.env` para cenários em que front e API estão em domínios distintos.

## 2. Camadas do backend

| Camada | Pasta | Responsabilidade |
|---|---|---|
| Configuração | `app/core` | Settings via `.env` (pydantic-settings), engine/sessão, segurança (hash, JWT), exceções de domínio |
| Rotas (controllers) | `app/api/v1/routes` | HTTP: parâmetros, status codes, dependências de auth. Sem regra de negócio |
| Schemas | `app/schemas` | Contratos de entrada/saída (Pydantic v2), validação |
| Services | `app/services` | Regras de negócio: transações, categorias, metas, dashboard, relatórios, insights, exportação |
| Repositories | `app/repositories` | Consultas SQLAlchemy, sempre escopadas por `user_id` |
| Models | `app/models` | Tabelas ORM |
| Migrations | `alembic/` | Versionamento do esquema |
| Testes | `tests/` | Pytest + TestClient, banco isolado por teste |

## 3. Modelo de dados

```
users ─┬──< categories ──< transactions
       ├──< transactions
       └──< financial_goals
```

* **users** — `id (UUID PK)`, `name`, `email (único, indexado)`, `hashed_password`, `is_active`, timestamps.
* **categories** — `id`, `user_id (FK → users, CASCADE)`, `name`, `type ('income'|'expense')`,
  `color`, `icon`, timestamps. `UNIQUE(user_id, name, type)`.
* **transactions** — `id`, `user_id (FK CASCADE)`, `category_id (FK RESTRICT)`, `type`,
  `description`, `amount NUMERIC(14,2) > 0`, `date`, `notes`, timestamps.
  Índices: `(user_id, date)`, `(user_id, category_id)`, `(user_id, type, date)`.
* **financial_goals** — `id`, `user_id (FK CASCADE)`, `name`, `description`, `target_amount > 0`,
  `current_amount >= 0`, `deadline`, timestamps.

Decisões:
* Valores monetários em `NUMERIC(14,2)` / `Decimal` — nunca `float`.
* `type` como `VARCHAR` + `CHECK` (portável e simples de migrar, ao invés de ENUM nativo).
* A FK `transactions.category_id` é `RESTRICT`: uma categoria com transações só pode ser excluída
  informando uma categoria de destino (`?reassign_to=`), que recebe as transações. Nada é perdido.
* Ao registrar-se, o usuário recebe as categorias padrão (Alimentação, Transporte, … Salário,
  Investimentos, Outros). Elas são editáveis e excluíveis como qualquer outra.

## 4. Inteligência financeira (regras determinísticas)

O módulo `insight_service` gera insights **somente a partir dos dados do usuário**; quando não há
histórico suficiente ele diz isso, em vez de inventar:

* **Maiores gastos**: top categorias do mês com participação percentual.
* **Alerta de aumento**: despesa total do mês vs. média dos 3 meses anteriores (> 20%) e por
  categoria vs. mês anterior (> 30% e diferença relevante).
* **Taxa de poupança**: negativa → alerta; abaixo de 10% → sugestão; acima de 20% → reconhecimento.
* **Sugestão de economia**: reduzir 10% na categoria com maior gasto → economia mensal/anual calculada.
* **Padrões**: dia da semana com mais gastos, peso do fim de semana, despesas recorrentes
  (mesma descrição presente nos últimos 3 meses).

## 5. Frontend

| Pasta | Conteúdo |
|---|---|
| `src/services` | Instância Axios + um módulo por recurso da API |
| `src/contexts` | `AuthContext` (sessão), `ToastContext` (feedback) |
| `src/hooks` | `useAuth`, `useApi` (carregamento/erro/refetch), `useDebounce` |
| `src/components/ui` | Design system: Button, Input, Select, Modal, Card, Badge, ProgressBar… |
| `src/components/*` | Componentes de domínio (formulários, tabelas, gráficos) |
| `src/pages` | Telas roteadas |
| `src/types` | Tipos que espelham os schemas da API |
| `src/utils` | Formatação (BRL, datas) e helpers |

## 6. Dificuldades técnicas identificadas e como foram tratadas

| Dificuldade | Solução |
|---|---|
| Precisão monetária | `Decimal` no backend, `NUMERIC` no banco; a API serializa como número com 2 casas |
| Fuso horário / "mês atual" | O frontend envia o mês (`YYYY-MM`) que o usuário está vendo; o backend não presume fuso |
| Excluir categoria com transações | FK `RESTRICT` + reatribuição explícita; API devolve `409` com a contagem |
| Isolamento entre usuários | Filtro por `user_id` em **todos** os repositórios + testes específicos de isolamento |
| Limite de 72 bytes do bcrypt | Validação do tamanho da senha no schema |
| Testes sem PostgreSQL | Modelos portáveis; testes usam SQLite em memória, produção usa PostgreSQL |
| Geração de PDF | `reportlab` no servidor, streaming do arquivo com `Content-Disposition` |
| Token em SPA | JWT com expiração curta, logout automático em `401`; CORS restrito |
