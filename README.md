# ACME Salary Management

A web application for ACME's **HR Manager** to manage salary data for about **10,000 employees across
10 countries** and to answer *"how does the org pay people?"*. It replaces the current Excel workbooks.

| | |
|---|---|
| **Backend** | Python · Django 6 · Django REST Framework · django-filter · drf-spectacular · SQLite |
| **Frontend** | React 19 · TypeScript · Vite · Material UI · TanStack Query · React Router |
| **Tests** | pytest + factory_boy (92 tests, 100% coverage) · Vitest + Testing Library + MSW (62 tests) |

🌐 **Live demo:** https://salary-management-lake.vercel.app (public, dummy data, no login)

📄 **Docs:** [Requirements](docs/requirements.md) · [Architecture](docs/architecture.md) · [Technical design](docs/design.md) · [Deployment](docs/deployment.md)

## Features

- **Employee directory**: server-side pagination, search (name, email, code), filters (country,
  department), and sorting by name, hire date or salary in USD across currencies. The list state
  lives in the URL.
- **Add / edit / delete employees** with client- and server-side validation. Delete asks for
  confirmation by name.
- **Multi-currency salaries**: stored in local currency, normalised to USD for comparison using a
  maintained rate table (edit it in Django admin).
- **Insights**: org summary (headcount, payroll, average and median); pay by country; pay by job title
  within a country (min / median / average / max); pay by department.
- **Seed script** that generates 10,000 realistic employees in about 1 second.
- **OpenAPI 3** schema at `/api/schema/`, with Swagger UI at `/api/docs/`.

## Quick start

Requires Python 3.12+ and Node 20+.

```bash
make setup          # venv + pip install, npm ci, migrate, seed 10,000 employees
make run-backend    # http://127.0.0.1:8000  (API, /api/docs/, /admin/)
make run-frontend   # http://localhost:5173  (proxies /api to Django)
```

<details>
<summary>Without make</summary>

```bash
# Backend
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements/dev.txt
python manage.py migrate                       # also loads countries & currencies
python manage.py seed_employees --seed 42      # 10,000 employees (use --clear to replace)
python manage.py runserver

# Frontend (second terminal)
cd frontend
npm ci
npm run dev
```
</details>

### Seed command

```bash
python manage.py seed_employees [--count 10000] [--seed 42] [--clear]
```

- `--seed` makes the data reproducible.
- `--clear` replaces existing employees. Without it, new employees are appended.
- Names use a locale that matches each country. Salaries come from realistic USD bands per job
  title, scaled by a country cost factor and converted to local currency.

## Tests

```bash
make test           # both suites
cd backend && .venv/bin/pytest          # with coverage report
cd frontend && npm test                 # or: npm run coverage
make lint           # ruff, oxlint, tsc
```

The project was built **test-first**. Each commit adds failing tests, then the code that makes them
pass, so every commit is green. See [design.md §5](docs/design.md#5-testing-strategy-tdd).

## Project structure

```
backend/
  config/settings/{base,local,test,production}.py   env-driven settings
  apps/core/          health check, pagination
  apps/geography/     Currency & Country reference data (+ data migration)
  apps/employees/     Employee model, CRUD API, filters, seed command
  apps/insights/      salary analytics: selectors (SQL aggregates + median) and views
frontend/src/
  api/                typed fetch client and endpoints
  features/employees/ directory, form, validation, query hooks
  features/insights/  insights page, KPI cards, sections
  components/         layout, page header, loading/empty/error states
  test/               MSW server, fixtures, render helper
docs/                 requirements, architecture, design
```

## Configuration

| Variable | Default | Purpose |
|----------|---------|---------|
| `DJANGO_SETTINGS_MODULE` | `config.settings.local` (manage.py) / `production` (wsgi) | Settings profile |
| `DJANGO_SECRET_KEY` | dev key; **required** in production | Django secret |
| `DATABASE_URL` | `sqlite:///backend/db.sqlite3` | Any `dj-database-url` URL, e.g. PostgreSQL |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated |
| `CORS_ALLOWED_ORIGINS` | Vite dev origins (local) | Comma-separated |
| `VITE_API_BASE_URL` | `/api` | Frontend API base URL |

Production: the hosted demo runs on Vercel (two projects + Neon Postgres); see [docs/deployment.md](docs/deployment.md).
Elsewhere, run `gunicorn config.wsgi` behind HTTPS and serve `frontend/dist` as static files.

## Deliberately out of scope (v1)

v1 has no authentication, payroll processing, salary history, live FX rates or Excel import.
[requirements.md §3](docs/requirements.md#3-deliberately-left-out-and-why) explains why. **Add
authentication before any real deployment.**
