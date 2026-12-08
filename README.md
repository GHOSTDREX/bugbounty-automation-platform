# Bug Bounty Automation Platform

A production-ready platform for managing bug bounty programs, tracking
in-scope targets, and orchestrating reconnaissance/vulnerability scanning
with **Subfinder**, **HTTPX**, **Katana**, and **Nuclei** — running in
isolated Celery workers, with structured results stored in PostgreSQL.

> ⚠️ **Scope discipline matters.** This tool only queues scans against
> targets you've explicitly added and marked in-scope. Always confirm a
> target is actually authorized under the relevant program's policy before
> adding it — the tool enforces *that a target is marked in-scope*, not
> that it's legally authorized. That's on you.

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│  Next.js 15  │─────▶│   FastAPI    │─────▶│  PostgreSQL │
│  (frontend)  │ REST │   (backend)  │      │             │
└─────────────┘      └──────┬───────┘      └─────────────┘
                             │
                             │ enqueues jobs
                             ▼
                      ┌──────────────┐
                      │    Redis     │  (broker + result backend)
                      └──────┬───────┘
                             │
                             ▼
                      ┌──────────────┐      ┌──────────────────────┐
                      │Celery Workers│─────▶│ subfinder / httpx /   │
                      │  (isolated)  │      │ katana / nuclei (CLI) │
                      └──────────────┘      └──────────────────────┘
```

**Backend** follows clean architecture:
`api/` (thin routes) → `services/` (business logic) → `repositories/`
(data access) → `models/` (SQLAlchemy ORM). Pydantic `schemas/` define the
request/response contracts. Nothing in `services/` or `repositories/`
knows about FastAPI; nothing in `api/` talks to the database directly.

**Workers** implement a standardized `BaseScanner` interface
(`app/workers/scanners/base.py`) — each tool wrapper runs the binary as a
subprocess (no `shell=True`, explicit timeouts), parses its JSON-lines
output, and returns normalized `ScanResultItem` objects that get persisted
as `Finding` rows.

## Project layout

```
bugbounty-platform/
├── backend/
│   ├── app/
│   │   ├── core/            # config, security (JWT/bcrypt), logging
│   │   ├── db/               # SQLAlchemy base + session
│   │   ├── models/           # ORM models (User, Program, Target, Job, Finding)
│   │   ├── schemas/          # Pydantic request/response schemas
│   │   ├── repositories/     # data access layer
│   │   ├── services/         # business logic layer
│   │   ├── api/v1/endpoints/ # FastAPI routers
│   │   ├── workers/
│   │   │   ├── celery_app.py
│   │   │   ├── scanners/     # subfinder / httpx / katana / nuclei wrappers
│   │   │   └── tasks/        # Celery task definitions
│   │   ├── tests/            # pytest suite
│   │   └── main.py
│   ├── alembic/               # DB migrations
│   ├── Dockerfile             # API image
│   ├── Dockerfile.worker      # worker image (includes Go tool binaries)
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/               # Next.js App Router pages
│   │   ├── components/        # shared components + ui/ primitives
│   │   ├── lib/                # api client, auth context, utils
│   │   └── types/              # TS types mirroring backend schemas
│   └── Dockerfile
└── docker-compose.yml
```

## Getting started

### 1. Configure environment variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.local.example frontend/.env.local
```

Edit `backend/.env` and set a real `SECRET_KEY`:

```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

Never commit `.env` files — they're already gitignored.

### 2. Start everything with Docker Compose

```bash
docker compose up --build
```

This will:
- Start PostgreSQL and Redis
- Run Alembic migrations automatically before the API starts
- Start the FastAPI backend on `http://localhost:8000` (docs at `/docs` in non-production)
- Start 2 Celery worker replicas (with subfinder/httpx/katana/nuclei installed)
- Start Flower (Celery monitoring UI) on `http://localhost:5555`
- Start the Next.js frontend on `http://localhost:3000`

### 3. Create an account and start scanning

1. Visit `http://localhost:3000`, register, and log in.
2. Create a Program.
3. Add targets (single or bulk-import, one per line).
4. From the program page, use the "Run scan…" dropdown next to a target
   to queue a Subfinder / HTTPX / Katana / Nuclei / full-pipeline job.
5. Click "History" on a target to see job status and findings as they
   complete (poll or refresh — this scaffold doesn't include websockets/
   polling yet; see "Suggested next steps" below).

## Running locally without Docker

**Backend:**
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

**Worker** (requires subfinder/httpx/katana/nuclei on PATH):
```bash
cd backend
celery -A app.workers.celery_app worker --loglevel=info
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Running tests

```bash
cd backend
pip install -r requirements.txt
pytest app/tests/ -v
```

The test suite uses an in-memory SQLite DB via fixture overrides, so it
runs without a live Postgres instance. All 7 tests (auth flow, program/
target CRUD, cross-user isolation, bulk import) pass as shipped.

## Creating new migrations

```bash
cd backend
alembic revision --autogenerate -m "describe your change"
alembic upgrade head
```

## Security notes

- JWT `SECRET_KEY` and all credentials are environment-variable-only —
  nothing is hardcoded, and `.env` files are gitignored.
- Passwords are hashed with bcrypt via passlib.
- Scanner subprocess calls use list-form arguments (never `shell=True`),
  so there's no shell-injection surface from target values.
- Jobs are only queued against targets explicitly marked `in_scope=true`
  in the database — `JobService` refuses out-of-scope targets.
- Per-program concurrency limits (`MAX_CONCURRENT_JOBS_PER_PROGRAM`)
  prevent one program from monopolizing worker capacity.
- CORS origins, DB URL, and Redis URL are all configurable via environment
  variables — nothing points at a hardcoded host in code.

## Suggested next steps (not included in this scaffold)

- **Real-time job status**: swap polling for websockets or SSE so the
  frontend updates live as jobs complete.
- **Continuous monitoring**: a Celery Beat schedule that re-runs
  `full_recon` periodically per target, plus a diff engine that flags
  `Finding.is_new` and notifies (email/Slack/webhook) on new results.
- **Per-stage job tracking**: `full_recon` currently reuses one `Job` row
  across all four tool stages for simplicity — for production, chain
  separate `Job` rows per stage so partial progress is visible.
- **Rate limiting / auth hardening**: add request rate limiting (e.g.
  slowapi) and refresh-token rotation/revocation.
- **RBAC**: today every user only sees their own programs; team/role
  support would need a `program_members` join table.
- **Nuclei template updates**: schedule periodic `nuclei -update-templates`
  in the worker image/entrypoint so template coverage stays current.
