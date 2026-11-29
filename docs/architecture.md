# Architecture

## 1. System context

```mermaid
flowchart LR
    HR([HR Manager]) -->|browser| SPA[React SPA<br/>Vite · TypeScript · MUI]
    SPA -->|JSON over HTTPS<br/>/api/v1/*| API[Django REST API<br/>DRF]
    API -->|Django ORM| DB[(SQLite<br/>PostgreSQL-ready)]
    Admin([HR / Finance admin]) -->|/admin| API
```

The system has two deployable units:

| Unit | Tech | Responsibility |
|------|------|----------------|
| **Frontend** | React 19, TypeScript, Vite, Material UI, TanStack Query, React Router | Renders the UI. Holds no business rules beyond form validation hints. |
| **Backend** | Python 3, Django, Django REST Framework, django-filter, drf-spectacular | The single source of truth: validation, persistence, aggregation, OpenAPI schema. |

## 2. Backend layering

```mermaid
flowchart TB
    subgraph HTTP["HTTP layer (apps/*/views.py, urls.py)"]
        V[ViewSets / APIViews]
        S[Serializers<br/>input validation + output shape]
        F[FilterSets<br/>query-param filtering]
    end
    subgraph Domain["Domain layer"]
        SEL[Selectors<br/>apps/insights/selectors.py<br/>read-only aggregation queries]
        M[Models<br/>apps/*/models.py<br/>invariants + model validation]
    end
    subgraph Infra["Infrastructure"]
        ORM[Django ORM]
        DB[(Database)]
    end
    V --> S
    V --> F
    V --> SEL
    S --> M
    SEL --> ORM
    M --> ORM --> DB
```

**Why this layering, and no more.** CRUD on `Employee` is plain ModelViewSet territory, so it uses DRF's
generic views directly. A separate service or repository layer there would only wrap `.save()`.
The one place that has real logic is **insights**: aggregations, median calculation and currency
normalisation. That logic lives in a **selectors** module, which is a set of plain functions that
take filters and return data. This keeps views thin, lets the logic be unit tested without HTTP, and
gives one place to swap the SQLite median for PostgreSQL's `percentile_cont` later.

No other design patterns are used on purpose. See [design.md §6](design.md#6-design-decisions).

## 3. Code layout

```
backend/
├── config/                  # project wiring only
│   ├── settings/
│   │   ├── base.py          # shared settings, all env-driven
│   │   ├── local.py         # developer defaults (DEBUG, CORS for Vite)
│   │   ├── test.py          # fast hasher, in-memory DB
│   │   └── production.py    # security hardening, required env vars
│   ├── urls.py              # /api/v1/, /api/schema/, /api/docs/, /admin/
│   └── wsgi.py / asgi.py
├── apps/
│   ├── core/                # cross-cutting: health check, pagination
│   ├── geography/           # Currency + Country reference data
│   ├── employees/           # Employee model, CRUD API, filters, seed command
│   └── insights/            # read-only salary analytics (selectors + views)
└── requirements/{base,dev}.txt

frontend/
└── src/
    ├── api/                 # typed HTTP client + endpoint functions
    ├── features/
    │   ├── employees/       # list page, form, hooks
    │   └── insights/        # insights page, tables, hooks
    ├── components/          # shared layout / UI pieces
    ├── lib/                 # formatting helpers
    └── test/                # test setup, MSW handlers
```

Each Django app owns its models, serializers, views, urls and `tests/` package. The apps depend
in one direction only: `insights → employees → geography`, and `core` is used by all.

## 4. Request flow (example: pay by job title in India)

```mermaid
sequenceDiagram
    participant UI as Insights page
    participant API as InsightsByJobTitleView
    participant SEL as selectors.salary_stats_by_job_title
    participant DB as DB
    UI->>API: GET /api/v1/insights/by-job-title/?country=IN
    API->>API: validate query params (country exists)
    API->>SEL: salary_stats_by_job_title(country=IN)
    SEL->>DB: GROUP BY job_title → COUNT, MIN, MAX, AVG
    SEL->>DB: SELECT job_title, salary ORDER BY job_title, salary
    SEL->>SEL: compute medians per group
    SEL-->>API: list[dict]
    API-->>UI: 200 {country, currency, results: [...]}
```

## 5. Scalability & production readiness

| Concern | v1 approach | Path when it grows |
|---------|-------------|--------------------|
| **List performance** | Server-side pagination (page size 25, max 100), DB indexes on `country`, `department`, `job_title`, `last_name`, `salary`, `select_related` to avoid N+1 queries | Keyset pagination when tables reach millions of rows |
| **Aggregations** | Pushed down to SQL (`COUNT/MIN/MAX/AVG/SUM`). The median is computed in Python from one ordered query, which takes about 10 ms at 10k rows | PostgreSQL `percentile_cont`, or materialised summary tables refreshed on write |
| **Database** | SQLite with WAL mode via `DATABASE_URL` | Set `DATABASE_URL=postgres://…`. No code changes, because no SQLite-specific SQL is used |
| **Config & secrets** | Environment variables only (`DJANGO_SECRET_KEY`, `DATABASE_URL`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`) | Secrets manager |
| **Statelessness** | No server-side session state used by the API | Horizontal scaling behind a load balancer |
| **Serving** | `gunicorn config.wsgi` for the API and the static Vite build from a CDN or nginx | Containerise both, one image each |
| **Observability** | `/api/health/` endpoint, structured logging config | Ship logs and metrics to the org's stack |
| **API evolution** | Versioned prefix `/api/v1/`, OpenAPI schema | `/api/v2/` side by side |
| **Security** | Production settings enforce HTTPS cookies, HSTS and a strict `ALLOWED_HOSTS`. Auth is **not** in v1 (see requirements) | DRF `IsAuthenticated` default plus SSO (OIDC) |
