"""Read-only salary analytics.

Aggregates (count/min/max/avg/sum) run in SQL. SQLite has no percentile function, so medians
come from one ordered query per call (see ``_medians_by_group``). On PostgreSQL that single
helper can be replaced with ``percentile_cont`` without touching callers.
"""

from collections.abc import Iterable, Sequence
from decimal import ROUND_HALF_UP, Decimal
from itertools import groupby
from typing import Any

from django.db.models import Avg, Count, DecimalField, ExpressionWrapper, F, Max, Min, QuerySet, Sum

from apps.employees.models import Employee

CENTS = Decimal("0.01")

SALARY_USD = ExpressionWrapper(
    F("salary") * F("country__currency__rate_to_usd"),
    output_field=DecimalField(max_digits=18, decimal_places=2),
)


def _money(value: Any) -> Decimal | None:
    """Normalise DB numerics (Decimal or float on SQLite) to 2dp Decimal."""
    if value is None:
        return None
    return Decimal(str(value)).quantize(CENTS, rounding=ROUND_HALF_UP)


def median(sorted_values: Sequence[Decimal]) -> Decimal | None:
    n = len(sorted_values)
    if n == 0:
        return None
    mid = n // 2
    if n % 2:
        return Decimal(sorted_values[mid])
    return (Decimal(sorted_values[mid - 1]) + Decimal(sorted_values[mid])) / 2


def _medians_by_group(queryset: QuerySet, group_field: str | None, value) -> dict[Any, Decimal]:
    """Median of ``value`` per ``group_field`` value (or a single ``None`` group)."""
    qs = queryset.annotate(_value=value)
    if group_field is None:
        values = [Decimal(str(v)) for v in qs.order_by("_value").values_list("_value", flat=True)]
        return {None: median(values)}

    rows: Iterable = qs.order_by(group_field, "_value").values_list(group_field, "_value")
    return {
        key: median([Decimal(str(v)) for _, v in group])
        for key, group in groupby(rows, key=lambda row: row[0])
    }


def _employees(country_code: str | None = None) -> QuerySet:
    qs = Employee.objects.all()
    if country_code:
        qs = qs.filter(country_id=country_code)
    return qs


def org_summary() -> dict[str, Any]:
    qs = _employees()
    totals = qs.aggregate(
        headcount=Count("id"),
        total_payroll_usd=Sum(SALARY_USD),
        avg_salary_usd=Avg(SALARY_USD),
        country_count=Count("country", distinct=True),
        department_count=Count("department", distinct=True),
    )
    return {
        "headcount": totals["headcount"],
        "total_payroll_usd": _money(totals["total_payroll_usd"] or 0),
        "avg_salary_usd": _money(totals["avg_salary_usd"]),
        "median_salary_usd": _money(_medians_by_group(qs, None, SALARY_USD)[None]),
        "country_count": totals["country_count"],
        "department_count": totals["department_count"],
    }


def salary_stats_by_country() -> list[dict[str, Any]]:
    qs = _employees()
    medians = _medians_by_group(qs, "country_id", F("salary"))
    rows = (
        qs.values("country_id", "country__name", "country__currency_id")
        .annotate(
            headcount=Count("id"),
            min_salary=Min("salary"),
            max_salary=Max("salary"),
            avg_salary=Avg("salary"),
            avg_salary_usd=Avg(SALARY_USD),
            total_payroll_usd=Sum(SALARY_USD),
        )
        .order_by("-headcount", "country__name")
    )
    return [
        {
            "country": row["country_id"],
            "country_name": row["country__name"],
            "currency": row["country__currency_id"],
            "headcount": row["headcount"],
            "min_salary": _money(row["min_salary"]),
            "max_salary": _money(row["max_salary"]),
            "avg_salary": _money(row["avg_salary"]),
            "median_salary": _money(medians[row["country_id"]]),
            "avg_salary_usd": _money(row["avg_salary_usd"]),
            "total_payroll_usd": _money(row["total_payroll_usd"]),
        }
        for row in rows
    ]


def salary_stats_by_job_title(country_code: str) -> list[dict[str, Any]]:
    """Per job title within one country, in that country's currency."""
    qs = _employees(country_code)
    medians = _medians_by_group(qs, "job_title", F("salary"))
    rows = (
        qs.values("job_title")
        .annotate(
            headcount=Count("id"),
            min_salary=Min("salary"),
            max_salary=Max("salary"),
            avg_salary=Avg("salary"),
        )
        .order_by("job_title")
    )
    return [
        {
            "job_title": row["job_title"],
            "headcount": row["headcount"],
            "min_salary": _money(row["min_salary"]),
            "max_salary": _money(row["max_salary"]),
            "avg_salary": _money(row["avg_salary"]),
            "median_salary": _money(medians[row["job_title"]]),
        }
        for row in rows
    ]


def salary_stats_by_department(country_code: str | None = None) -> list[dict[str, Any]]:
    """Per department, normalised to USD so departments are comparable across countries."""
    qs = _employees(country_code)
    medians = _medians_by_group(qs, "department", SALARY_USD)
    rows = (
        qs.values("department")
        .annotate(
            headcount=Count("id"),
            avg_salary_usd=Avg(SALARY_USD),
            total_payroll_usd=Sum(SALARY_USD),
        )
        .order_by("department")
    )
    return [
        {
            "department": row["department"],
            "headcount": row["headcount"],
            "avg_salary_usd": _money(row["avg_salary_usd"]),
            "median_salary_usd": _money(medians[row["department"]]),
            "total_payroll_usd": _money(row["total_payroll_usd"]),
        }
        for row in rows
    ]
