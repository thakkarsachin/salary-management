from datetime import timedelta
from decimal import Decimal

import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.db.models import ProtectedError
from django.utils import timezone

from apps.employees.models import Employee
from apps.geography.models import Country

from .factories import EmployeeFactory

pytestmark = pytest.mark.django_db


def test_full_name_joins_first_and_last_name():
    employee = EmployeeFactory.build(first_name="Asha", last_name="Rao")
    assert employee.full_name == "Asha Rao"


def test_str_shows_code_and_name():
    employee = EmployeeFactory.build(employee_code="EMP-000001", first_name="A", last_name="B")
    assert str(employee) == "EMP-000001 · A B"


def test_currency_follows_country():
    employee = EmployeeFactory.build(country=Country.objects.get(code="IN"))
    assert employee.currency.code == "INR"


def test_salary_usd_is_converted_with_country_rate():
    india = Country.objects.get(code="IN")
    employee = EmployeeFactory.build(country=india, salary=Decimal("1000000.00"))
    assert employee.salary_usd == india.currency.to_usd(Decimal("1000000.00"))


def test_employee_code_is_unique():
    EmployeeFactory(employee_code="EMP-1")
    with pytest.raises(IntegrityError):
        EmployeeFactory(employee_code="EMP-1")


def test_email_is_unique_case_insensitively():
    EmployeeFactory(email="asha@acme.example")
    with pytest.raises(IntegrityError):
        EmployeeFactory(email="ASHA@acme.example")


def test_salary_must_be_positive_at_db_level():
    with pytest.raises(IntegrityError):
        EmployeeFactory(salary=Decimal("0"))


def test_full_clean_rejects_future_hire_date():
    employee = EmployeeFactory.build(hire_date=timezone.localdate() + timedelta(days=1))
    with pytest.raises(ValidationError) as exc:
        employee.full_clean()
    assert "hire_date" in exc.value.message_dict


def test_full_clean_rejects_non_positive_salary():
    employee = EmployeeFactory.build(salary=Decimal("-1"))
    with pytest.raises(ValidationError) as exc:
        employee.full_clean()
    assert "salary" in exc.value.message_dict


def test_full_clean_accepts_valid_employee():
    EmployeeFactory.build().full_clean()


def test_country_with_employees_cannot_be_deleted():
    EmployeeFactory(country=Country.objects.get(code="GB"))
    with pytest.raises(ProtectedError):
        Country.objects.get(code="GB").delete()


def test_default_ordering_is_last_then_first_name():
    EmployeeFactory(first_name="Zed", last_name="Bloggs")
    EmployeeFactory(first_name="Amy", last_name="Bloggs")
    EmployeeFactory(first_name="Bob", last_name="Adams")
    assert [e.first_name for e in Employee.objects.all()] == ["Bob", "Amy", "Zed"]
