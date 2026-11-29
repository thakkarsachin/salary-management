from io import StringIO

import pytest
from django.core.management import CommandError, call_command
from django.utils import timezone

from apps.employees.models import Employee, EmploymentType
from apps.geography.models import Country

from .factories import EmployeeFactory

pytestmark = pytest.mark.django_db


def seed(*args: str) -> str:
    out = StringIO()
    call_command("seed_employees", *args, stdout=out)
    return out.getvalue()


def snapshot() -> list[tuple]:
    return list(
        Employee.objects.order_by("employee_code").values_list(
            "employee_code", "first_name", "last_name", "country_id", "job_title", "salary"
        )
    )


def test_creates_requested_number_of_employees():
    output = seed("--count", "300", "--seed", "1")

    assert Employee.objects.count() == 300
    assert "Created 300 employees" in output


def test_default_count_is_ten_thousand():
    from apps.employees.management.commands.seed_employees import Command

    parser = Command().create_parser("manage.py", "seed_employees")
    assert parser.parse_args([]).count == 10_000


def test_generated_rows_are_valid_employees():
    seed("--count", "200", "--seed", "7")

    today = timezone.localdate()
    for employee in Employee.objects.select_related("country__currency"):
        employee.full_clean()
        assert employee.salary > 0
        assert employee.hire_date <= today
        assert employee.email.endswith("@acme.example")
        assert employee.email == employee.email.lower()
        assert employee.email.split("@")[0].count(".") >= 2  # first.last.<n>


def test_data_spreads_across_countries_departments_and_employment_types():
    seed("--count", "1000", "--seed", "3")

    assert Employee.objects.values("country").distinct().count() == Country.objects.count()
    assert Employee.objects.values("department").distinct().count() >= 6
    assert set(Employee.objects.values_list("employment_type", flat=True)) == set(
        EmploymentType.values
    )


def test_salaries_are_realistic_relative_to_country_currency():
    seed("--count", "1000", "--seed", "5")

    for country in ("US", "IN", "JP"):
        sample = Employee.objects.filter(country_id=country).select_related("country__currency")
        usd = [e.salary_usd for e in sample if e.employment_type == EmploymentType.FULL_TIME]
        assert usd, country
        assert 5_000 < min(usd) and max(usd) < 600_000, country


def test_same_seed_produces_identical_data():
    seed("--count", "100", "--seed", "42")
    first = snapshot()
    seed("--count", "100", "--seed", "42", "--clear")

    assert snapshot() == first


def test_clear_replaces_existing_employees():
    EmployeeFactory(employee_code="MANUAL-1")

    seed("--count", "50", "--seed", "1", "--clear")

    assert Employee.objects.count() == 50
    assert not Employee.objects.filter(employee_code="MANUAL-1").exists()


def test_appending_does_not_collide_with_existing_rows():
    seed("--count", "50", "--seed", "1")
    seed("--count", "50", "--seed", "1")

    assert Employee.objects.count() == 100


def test_rejects_non_positive_count():
    with pytest.raises(CommandError):
        seed("--count", "0")


def test_generator_requires_reference_countries():
    from apps.employees.seeding import EmployeeGenerator

    with pytest.raises(ValueError):
        EmployeeGenerator(countries=[])
