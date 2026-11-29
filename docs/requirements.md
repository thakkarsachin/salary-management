# Salary Management — Requirements (v1)

**Persona:** HR Manager at ACME · **Scale:** ~10,000 employees across multiple countries · **Status:** Agreed for v1

## 1. Goal

Replace the Excel workbooks HR uses today with a web application where the HR Manager can
**(a) maintain salary data for every employee** and **(b) answer "how does the org pay people?"**
without building pivot tables by hand.

Success means the HR Manager can, in under a minute and without a spreadsheet:

- find any employee and view or correct their salary;
- add a new hire or remove a leaver;
- answer questions such as *"What do we pay a Software Engineer in India: min, max, average, median?"*,
  *"Which country costs us the most?"* and *"How does average pay compare across departments in USD?"*

## 2. Scope & features (in v1)

| # | Feature | Notes |
|---|---------|-------|
| F1 | **Employee directory**: a paginated list of all employees | Server-side pagination, sorting and filtering, so it stays fast at 10k+ rows |
| F2 | **Search & filter** | Free-text search (name, email, employee code). Filters: country, department, job title, employment type |
| F3 | **Create / edit / delete an employee** | Fields: employee code, name, email, job title, department, country, employment type, hire date, annual gross salary |
| F4 | **Validation** | Unique employee code and email, salary > 0, hire date not in the future, country must exist |
| F5 | **Multi-currency salaries** | Each salary is stored in the local currency of the employee's country. A USD-normalised value is derived for cross-country comparison |
| F6 | **Org summary** | Headcount, total annual payroll (USD), average and median salary (USD), number of countries and departments |
| F7 | **Pay by country** | Per country: headcount, min / max / average / median (local currency), average and total in USD |
| F8 | **Pay by job title within a country** | Min / max / average / median salary and headcount for each job title in the selected country |
| F9 | **Pay by department** | Headcount, average and median salary in USD, total payroll in USD (optionally filtered by country) |
| F10 | **Seed data** | A script that generates 10,000 realistic dummy employees for demos and load checks |
| F11 | **API documentation** | OpenAPI schema and Swagger UI generated from the code |

**Non-functional requirements**

- List and insight endpoints respond in **< 500 ms** at 10,000 employees on a laptop (SQLite).
- Unit and API tests are written test-first, and CI fails on any failing test.
- The UI is minimal and industry-standard (Material UI), keyboard accessible, and usable at 1280 px and above.
- Configuration comes from the environment (12-factor), so moving from SQLite to PostgreSQL only needs a config change.

## 3. Deliberately left out (and why)

| Left out | Reasoning |
|----------|-----------|
| **Authentication & roles** | The only persona is one HR Manager, and the brief is about replacing Excel workflows. Auth adds a lot of surface (login, sessions, permissions) without proving the core value. The API is structured so DRF authentication and permission classes can be switched on in one settings change. **Must be added before any real deployment.** |
| **Payroll processing** (payslips, tax, deductions, payouts) | That is a different product (statutory payroll) with legal accuracy needs that vary by country. The brief is about *managing salary data and understanding pay*. |
| **Salary revision history / audit trail** | Useful, but v1 answers "what do we pay *now*". The data model keeps salary on the employee, and a `SalaryRevision` table can be added later without breaking the API. |
| **Live FX rates** | Rates are kept in a reference table, editable in Django admin. A live feed adds an external dependency and makes reports change from day to day. Fixed, reviewed rates are what finance teams usually report against. |
| **Excel import / export** | It would ease migration, but it is a one-off task that the seed/import tooling can cover. It is the first candidate for v1.1. |
| **Employee self-service, manager views, approvals/workflows** | These belong to personas other than the HR Manager. |
| **Bonuses, equity, allowances, benefits** | v1 tracks annual gross base salary only, which keeps comparisons like-for-like. |
| **Multi-tenancy, i18n of the UI** | There is a single organisation (ACME), and the HR team works in English. |
| **Production database (PostgreSQL)** | SQLite was requested and is enough for 10k rows. The code avoids SQLite-only features, so switching is a config change (see architecture doc). |

## 4. Assumptions

- Salary means **annual gross base salary**, in the **local currency of the employee's work country**.
- Each country has exactly one payroll currency (for example DE and FR both use EUR).
- Exchange rates are expressed as *1 unit of local currency = X USD* and are maintained by HR or Finance.
