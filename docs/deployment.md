# Deployment (Vercel)

The hosted demo runs as **two Vercel projects** built from this one repository, plus a **Neon Postgres**
database added through the Vercel Marketplace.

```mermaid
flowchart LR
    U([Browser]) -->|https| FE["salary-management<br/>Vercel project · root: frontend/<br/>static Vite build on the CDN"]
    FE -->|"rewrite /api/* (server-side proxy)"| BE["salary-management-api<br/>Vercel project · root: backend/<br/>Django as one serverless function"]
    BE -->|DATABASE_URL, pooled| DB[(Neon Postgres)]
    Dev([Maintainer laptop]) -.->|"make demo-db-reset<br/>unpooled connection"| DB
```

| Project | Root directory | What Vercel does |
|---------|----------------|------------------|
| `salary-management` | `frontend/` | Detects Vite, runs `npm run build`, serves `dist/` from the CDN. [`frontend/vercel.json`](../frontend/vercel.json) proxies `/api/*` to the API project and sends every other path to `index.html` (SPA routing). |
| `salary-management-api` | `backend/` | Detects Django (`manage.py`), installs `requirements.txt` on the Python version in `.python-version`, runs `collectstatic` (admin assets go to the CDN) and serves `config.wsgi.application` as one function. |

The browser only talks to the frontend domain, so the app needs **no CORS configuration**, and the
frontend keeps its default `VITE_API_BASE_URL=/api`.

## Why this shape

- **Two projects, not one.** Vercel's zero-config Django takes over the whole project it runs in. Keeping
  the SPA in its own project lets each side use its native preset, with no hand-written build glue.
- **Postgres in the cloud, SQLite locally.** Vercel functions have a read-only, per-instance filesystem,
  so a SQLite file there cannot keep writes. The code reads `DATABASE_URL` (via `dj-database-url`), so
  switching needs no code changes. Local development and the test suite stay on SQLite.
- **No persistent connections.** Production sets `CONN_MAX_AGE=0` with health checks. Serverless
  instances are short-lived, and Neon's pooler handles connection reuse.
- **Migrations run from a maintainer machine, not in the build.** This keeps preview deployments from
  migrating the production database. It's fine at demo scale; a CI job would take this over for a real team.

## Environment variables (API project, Production)

| Variable | Value | Source |
|----------|-------|--------|
| `DJANGO_SETTINGS_MODULE` | `config.settings.production` | set manually |
| `DJANGO_SECRET_KEY` | 50+ random characters | set manually (sensitive) |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, … | Neon connection strings | added by the Neon integration |

`ALLOWED_HOSTS` picks up Vercel's `VERCEL_URL`, `VERCEL_BRANCH_URL` and `VERCEL_PROJECT_PRODUCTION_URL`
automatically (see `config/settings/production.py`).

## First-time setup

```bash
npx vercel login

# API project
cd backend
npx vercel link --yes --project salary-management-api
npx vercel env add DJANGO_SETTINGS_MODULE production      # config.settings.production
python3 -c "import secrets; print(secrets.token_urlsafe(50))" | npx vercel env add DJANGO_SECRET_KEY production --sensitive
# Vercel dashboard → salary-management-api → Storage → Create Database → Neon → connect (Production)
npx vercel env pull .env.vercel --environment production   # git-ignored
cd .. && make demo-db-reset                                # migrate + seed 10,000 employees
cd backend && npx vercel deploy --prod

# Frontend project (update the API URL in frontend/vercel.json if Vercel assigned a different one)
cd ../frontend
npx vercel link --yes --project salary-management
npx vercel deploy --prod
```

## Day-to-day

| Task | Command |
|------|---------|
| Deploy API | `cd backend && npx vercel deploy --prod` |
| Deploy frontend | `cd frontend && npx vercel deploy --prod` |
| Apply new migrations | `make demo-db-migrate` (deploy the API afterwards) |
| Reset demo data | `make demo-db-reset` |
| Edit exchange rates | `cd backend && scripts/remote-manage.sh createsuperuser` once, then use `/admin/` on the API domain |

## Before real data goes in

The demo is public and has **no authentication** ([requirements §3](requirements.md#3-deliberately-left-out-and-why)).
Anyone with the link can edit or delete employees. Before loading real salaries:

1. Add authentication (DRF `IsAuthenticated` plus SSO or token login) and restrict the API project.
2. Run migrations from CI with a dedicated database role instead of from a laptop.
3. Use a Neon branch for preview deployments so they never touch production data.
