# Technical Design

## 1. Data model

```mermaid
erDiagram
    CURRENCY ||--o{ COUNTRY : "is payroll currency of"
    COUNTRY  ||--o{ EMPLOYEE : "employs"

    CURRENCY {
        char(3)  code PK "ISO 4217, e.g. INR"
        varchar  name
        decimal  rate_to_usd "1 unit = X USD (12,6)"
    }
    COUNTRY {
        char(2)  code PK "ISO 3166-1 alpha-2, e.g. IN"
        varchar  name
        char(3)  currency_id FK
    }
    EMPLOYEE {
        bigint   id PK
        varchar  employee_code UK "e.g. EMP-000123"
        varchar  first_name
        varchar  last_name
        varchar  email UK
        varchar  job_title "indexed"
        varchar  department "indexed"
        char(2)  country_id FK "indexed"
        varchar  employment_type "full_time | part_time | contractor"
        date     hire_date
        decimal  salary "annual gross, local currency (12,2)"
        datetime created_at
        datetime updated_at
    }
```

**Modelling decisions**

- **The salary currency comes from the country.** Each country has one payroll currency, so storing the
  currency on the employee as well would only allow the two to disagree.
- **`job_title` and `department` are indexed text columns, not lookup tables.** HR's data comes from
  free-form spreadsheets, and v1 has no screens to manage those lists. Distinct values are served
  through `/api/v1/lookups/` for the filter dropdowns. They can be promoted to tables later in one migration.
- **Money is `Decimal`**, never float, in storage and in API payloads (serialised as strings).
- **Reference data** (currencies, countries, illustrative FX rates) is loaded by a **data migration**,
  so every environment, test databases included, has it. Rates can be edited in Django admin.
- Composite index `(country, job_title)` supports the most common insight query.

## 2. REST API (v1)

Base path: `/api/v1/`. JSON in and out. Errors use DRF's standard shape (`{"field": ["message"]}` for
validation, `{"detail": "..."}` otherwise). The full schema is served at `/api/schema/`, with Swagger UI at `/api/docs/`.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/health/` *(at `/api/health/`)* | Liveness check |
| GET | `/countries/` | All countries with currency and rate (unpaginated, small) |
| GET | `/lookups/` | Distinct `departments`, `job_titles`, plus `employment_types` choices |
| GET | `/employees/` | Paginated list. Query: `page`, `page_size`, `search`, `country`, `department`, `job_title`, `employment_type`, `ordering` |
| POST | `/employees/` | Create |
| GET | `/employees/{id}/` | Retrieve |
| PUT/PATCH | `/employees/{id}/` | Update |
| DELETE | `/employees/{id}/` | Delete |
| GET | `/insights/summary/` | Org-wide headcount and payroll figures (USD) |
| GET | `/insights/by-country/` | Stats per country (local currency + USD) |
| GET | `/insights/by-job-title/?country=XX` | Stats per job title within a country (local currency). `country` is required |
| GET | `/insights/by-department/[?country=XX]` | Stats per department (USD) |

**Employee representation**

```json
{
  "id": 42,
  "employee_code": "EMP-000042",
  "first_name": "Asha",
  "last_name": "Rao",
  "full_name": "Asha Rao",
  "email": "asha.rao@acme.example",
  "job_title": "Software Engineer",
  "department": "Engineering",
  "country": "IN",
  "country_name": "India",
  "currency": "INR",
  "employment_type": "full_time",
  "hire_date": "2022-04-01",
  "salary": "1850000.00",
  "salary_usd": "22200.00",
  "created_at": "...",
  "updated_at": "..."
}
```

`full_name`, `country_name`, `currency`, `salary_usd`, `created_at` and `updated_at` are read-only.
`ordering` accepts `last_name`, `hire_date`, `salary`, `salary_usd` and `employee_code`, with a `-` prefix
for descending order. Sorting by `salary` only makes sense inside one country, so the UI sorts by `salary_usd`.

**Insight row example** (`/insights/by-job-title/?country=IN`)

```json
{
  "country": "IN",
  "currency": "INR",
  "results": [
    {"job_title": "Software Engineer", "headcount": 312,
     "min_salary": "900000.00", "max_salary": "3400000.00",
     "avg_salary": "1820000.00", "median_salary": "1790000.00"}
  ]
}
```

## 3. Insights computation

- `COUNT`, `MIN`, `MAX`, `AVG` and `SUM` are computed in SQL with `GROUP BY`.
- USD values are computed in SQL as `salary * country.currency.rate_to_usd`.
- **Median.** SQLite has no percentile function. `selectors._medians_by_group()` runs a single query
  ordered by `(group, value)` and takes the middle element of each group. That is O(n) memory, about
  10k numbers, which is trivial. This function is the only thing to replace with `percentile_cont`
  on PostgreSQL.
- All amounts are rounded to 2 decimal places (`ROUND_HALF_UP`) at the selector boundary.

## 4. Frontend design

- **Routes:** `/employees` (directory), `/employees/new`, `/employees/:id/edit`, `/insights`.
- **Layout:** a top app bar and a left navigation drawer (Employees, Insights). Content is width-constrained.
- **Data:** TanStack Query handles caching and invalidation. List state (page, sort, filters, search)
  lives in the **URL query string**, so views are shareable and survive a refresh.
- **Directory:** an MUI table with server-side pagination and sorting, a debounced search box,
  country and department filters, and row actions (edit, delete). Delete asks for confirmation and
  names the employee.
- **Form:** visible labels, validation on blur, and server validation errors mapped to fields. The
  currency is shown next to the salary field and follows the selected country.
- **Insights:** summary KPI cards, a by-country table (with inline bars comparing USD averages), a
  country picker that drives the by-job-title table (defaults to the largest country; `?country=`),
  and a by-department table with an optional country scope (`?scope=`). Each section loads and
  fails on its own.
- **States:** every data view has loading (skeleton), empty and error (with retry) states.

## 5. Testing strategy (TDD)

Every feature is driven by a failing test first (red → green → refactor), and every commit is green.

| Layer | Tool | What is tested |
|-------|------|----------------|
| Models | pytest-django | Constraints, validation, derived properties |
| Selectors | pytest-django + factory_boy | Aggregation maths (min/max/avg/median, odd/even groups, currency conversion, filters, empty data) |
| API | DRF `APIClient` | Status codes, payload shape, validation errors, filters, search, ordering, pagination |
| Seed command | pytest-django | Row count, idempotency flags, valid data, determinism with a seed |
| Frontend units | Vitest | Formatters, query-string helpers |
| Frontend components | Vitest + React Testing Library + MSW | Rendering, loading/empty/error states, user interactions, API calls |

Commands: `pytest` (backend, with coverage) and `npm test` (frontend).

## 6. Design decisions

| Decision | Chosen | Rejected and why |
|----------|--------|------------------|
| Business logic placement | DRF generics for CRUD, **selectors** for analytics | A service/repository layer for CRUD would be pure indirection here |
| Patterns | None beyond selectors and DRF's own (serializers, filter sets) | Strategy, factory and similar patterns had no varying behaviour to justify them |
| Settings | Split `base/local/test/production`, env-driven | A single settings module mixes dev and prod concerns |
| Filtering | `django-filter` FilterSet | Hand-rolled query parsing |
| API docs | `drf-spectacular` (OpenAPI 3) | Hand-written docs drift from the code |
| Frontend state | TanStack Query + URL state | Redux would be overkill for server-state-only screens |
| UI kit | Material UI | Fully custom styling would cost more for a minimal internal tool |
| Seed data | Management command using Faker with locale per country and `bulk_create` in batches | Fixtures (10k-row JSON is slow and static) |
