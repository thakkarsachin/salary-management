# Deployment (Vercel)

**Live demo:** https://salary-management-lake.vercel.app · API: https://salary-management-api-one.vercel.app/api/docs/

The hosted demo runs as **two Vercel projects** built from this one repository, plus a **Neon Postgres**
database (Singapore) added through the Vercel Marketplace.

```mermaid
flowchart LR
    U([Browser]) -->|https| FE["salary-management<br/>Vercel project · root: frontend/<br/>static Vite build on the CDN"]
    FE -->|"rewrite /api/* (server-side proxy)"| BE["salary-management-api<br/>Vercel project · root: backend/<br/>Django as one function · region sin1"]
    BE -->|"DATABASE_URL (pooled)"| DB[("Neon Postgres<br/>ap-southeast-1")]
    BE -.->|"build: python manage.py release<br/>migrate + seed if empty"| DB
```

| Project | Root directory | What Vercel does |
|---------|----------------|------------------|
| `salary-management` | `frontend/` | Detects Vite, runs `npm run build`, serves `dist/` from the CDN. [`frontend/vercel.json`](../frontend/vercel.json) proxies `/api/*` to the API project and sends every other path to `index.html` (SPA routing). |
| `salary-management-api` | `backend/` | Detects Django (`manage.py`), installs `requirements.txt` on the Python version in `.python-version`, runs the release step ([`backend/vercel.json`](../backend/vercel.json)), runs `collectstatic` (admin assets go to the CDN) and serves `config.wsgi.application` as one function in **sin1**. |

The browser only talks to the frontend domain, so the app needs **no CORS configuration**, and the
frontend keeps its default `VITE_API_BASE_URL=/api`.

## Design decisions

- **Two projects, not one.** Vercel's zero-config Django takes over the whole project it runs in. Keeping
  the SPA in its own project lets each side use its native preset, with no hand-written build glue.
- **Postgres in the cloud, SQLite locally.** Vercel functions have a read-only, per-instance filesystem,
  so a SQLite file there cannot keep writes. The code reads `DATABASE_URL` (via `dj-database-url`), so
  the switch needed no code changes. Local development and the test suite stay on SQLite. The seeded
  demo returns the same insight figures on both databases.
- **Function region = database region.** With the default region (iad1, US East) and the database in
  Singapore, every request paid about 2 s just to open a connection. Pinning the function to `sin1`
  brought warm API responses down to roughly 0.2–0.5 s.
- **No persistent connections.** Production sets `CONN_MAX_AGE=0` with health checks. Reusing
  connections (`DB_CONN_MAX_AGE=60`) was tried and made no measurable difference on Vercel, so it was removed.
- **Migrations run in the production build.** Neon's variables are marked *sensitive*, so they can't be
  pulled to a laptop. They are available during the build, so the build command runs
  `python manage.py release`, which:
  - applies migrations;
  - seeds 10,000 demo employees **only if the table is empty**, so redeploys never overwrite data;
  - does nothing on preview builds (`VERCEL_ENV != production`), so previews can't touch production data.

## Environment variables (API project, Production)

| Variable | Value | Source |
|----------|-------|--------|
| `DJANGO_SETTINGS_MODULE` | `config.settings.production` | set manually |
| `DJANGO_SECRET_KEY` | 50+ random characters | set manually (sensitive) |
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `PG*`, `POSTGRES_*` | Neon connection details | added by the Neon integration (sensitive) |

`ALLOWED_HOSTS` picks up Vercel's `VERCEL_URL`, `VERCEL_BRANCH_URL` and `VERCEL_PROJECT_PRODUCTION_URL`
automatically (see `config/settings/production.py`).

## First-time setup (already done for the live demo)

```bash
npx vercel login

# API project
cd backend
npx vercel link --yes --project salary-management-api
printf 'config.settings.production' | npx vercel env add DJANGO_SETTINGS_MODULE --environment production
python3 -c "import secrets; print(secrets.token_urlsafe(50), end='')" | npx vercel env add DJANGO_SECRET_KEY --environment production --sensitive
# Vercel dashboard → salary-management-api → Storage → Create Database → Neon → connect to Production.
# Put the function in the database's region: "regions" in backend/vercel.json.
npx vercel deploy --prod          # build runs `manage.py release`: migrate + seed 10k employees

# Frontend project (set the API URL in frontend/vercel.json to the one Vercel assigned)
cd ../frontend
npx vercel link --yes --project salary-management
npx vercel deploy --prod
```

## Day-to-day

| Task | Command |
|------|---------|
| Deploy API (also applies new migrations) | `cd backend && npx vercel deploy --prod` |
| Deploy frontend | `cd frontend && npx vercel deploy --prod` |
| Reset demo data | `export DATABASE_URL='<Neon direct connection string>'` then `make demo-db-reset` |
| Edit exchange rates | `scripts/remote-manage.sh createsuperuser` once (same `DATABASE_URL`), then `/admin/` on the API domain |

Automatic deploys on `git push` need the Vercel account to have a GitHub login connection, then
`npx vercel git connect` in each of `backend/` and `frontend/`.

## Performance (measured from India, 10,000 employees)

| | Typical |
|---|---|
| Static pages (CDN) | 0.1–0.6 s |
| API, warm (list, search, every insight endpoint) | 0.2–0.5 s |
| API, first request after idle (function cold start) | ~2.3 s |

## Before real data goes in

The demo is public and has **no authentication** ([requirements §3](requirements.md#3-deliberately-left-out-and-why)).
Anyone with the link can edit or delete employees. Before loading real salaries:

1. Add authentication (DRF `IsAuthenticated` plus SSO or token login) and restrict the API project.
2. Use a Neon branch for preview deployments.
3. Move the release step to CI with a dedicated migration role if the team grows.
