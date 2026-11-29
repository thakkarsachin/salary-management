from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.employees.models import Employee
from apps.geography.models import Country

from .factories import EmployeeFactory

pytestmark = pytest.mark.django_db

LIST_URL = reverse("employee-list")


def detail_url(pk: int) -> str:
    return reverse("employee-detail", args=[pk])


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def payload():
    return {
        "employee_code": "EMP-900001",
        "first_name": "Asha",
        "last_name": "Rao",
        "email": "Asha.Rao@ACME.example ",
        "job_title": "Software Engineer",
        "department": "Engineering",
        "country": "IN",
        "employment_type": "full_time",
        "hire_date": "2023-04-01",
        "salary": "1850000.00",
    }


class TestList:
    def test_returns_paginated_employees_with_derived_fields(self, client):
        india = Country.objects.get(code="IN")
        EmployeeFactory(first_name="Asha", last_name="Rao", country=india, salary="1000000.00")

        response = client.get(LIST_URL)

        assert response.status_code == 200
        body = response.json()
        assert body["count"] == 1
        row = body["results"][0]
        assert row["full_name"] == "Asha Rao"
        assert row["country"] == "IN"
        assert row["country_name"] == "India"
        assert row["currency"] == "INR"
        assert row["salary"] == "1000000.00"
        assert Decimal(row["salary_usd"]) == india.currency.to_usd(Decimal("1000000"))

    def test_query_count_does_not_grow_with_rows(self, client, django_assert_num_queries):
        EmployeeFactory.create_batch(30)
        with django_assert_num_queries(2):  # COUNT + one page SELECT with joins
            client.get(LIST_URL)

    @pytest.mark.parametrize("term", ["asha", "RAO", "asha.rao@", "EMP-777", "Asha Rao"])
    def test_search_matches_name_email_and_code(self, client, term):
        EmployeeFactory(
            first_name="Asha",
            last_name="Rao",
            email="asha.rao@acme.example",
            employee_code="EMP-777",
        )
        EmployeeFactory(first_name="Ben", last_name="Smith")

        results = client.get(LIST_URL, {"search": term}).json()["results"]

        assert [r["full_name"] for r in results] == ["Asha Rao"]

    def test_filter_by_country(self, client):
        EmployeeFactory(country=Country.objects.get(code="IN"))
        EmployeeFactory(country=Country.objects.get(code="US"))

        results = client.get(LIST_URL, {"country": "IN"}).json()["results"]

        assert [r["country"] for r in results] == ["IN"]

    def test_filter_by_department_and_job_title_is_case_insensitive(self, client):
        EmployeeFactory(department="Engineering", job_title="Software Engineer")
        EmployeeFactory(department="Engineering", job_title="QA Engineer")
        EmployeeFactory(department="Sales", job_title="Account Executive")

        results = client.get(
            LIST_URL, {"department": "engineering", "job_title": "software engineer"}
        ).json()["results"]

        assert [r["job_title"] for r in results] == ["Software Engineer"]

    def test_filter_by_employment_type(self, client):
        EmployeeFactory(employment_type="contractor")
        EmployeeFactory(employment_type="full_time")

        results = client.get(LIST_URL, {"employment_type": "contractor"}).json()["results"]

        assert [r["employment_type"] for r in results] == ["contractor"]

    def test_order_by_salary_usd_compares_across_currencies(self, client):
        # 1,000,000 INR (~12k USD) must rank below 50,000 USD.
        EmployeeFactory(last_name="India", country=Country.objects.get(code="IN"), salary="1000000")
        EmployeeFactory(last_name="States", country=Country.objects.get(code="US"), salary="50000")

        results = client.get(LIST_URL, {"ordering": "-salary_usd"}).json()["results"]

        assert [r["last_name"] for r in results] == ["States", "India"]

    def test_order_by_hire_date(self, client):
        EmployeeFactory(last_name="New", hire_date="2024-01-01")
        EmployeeFactory(last_name="Old", hire_date="2015-01-01")

        results = client.get(LIST_URL, {"ordering": "hire_date"}).json()["results"]

        assert [r["last_name"] for r in results] == ["Old", "New"]

    def test_unknown_ordering_field_is_rejected(self, client):
        response = client.get(LIST_URL, {"ordering": "email"})
        assert response.status_code == 400


class TestCreate:
    def test_creates_employee_and_normalises_email(self, client, payload):
        response = client.post(LIST_URL, payload, format="json")

        assert response.status_code == 201, response.json()
        employee = Employee.objects.get(employee_code="EMP-900001")
        assert employee.email == "asha.rao@acme.example"
        assert response.json()["currency"] == "INR"

    def test_rejects_duplicate_email_regardless_of_case(self, client, payload):
        EmployeeFactory(email="asha.rao@acme.example")

        response = client.post(LIST_URL, payload, format="json")

        assert response.status_code == 400
        assert "email" in response.json()

    def test_rejects_duplicate_employee_code(self, client, payload):
        EmployeeFactory(employee_code="EMP-900001")

        response = client.post(LIST_URL, payload, format="json")

        assert response.status_code == 400
        assert "employee_code" in response.json()

    def test_rejects_future_hire_date(self, client, payload):
        payload["hire_date"] = (timezone.localdate() + timedelta(days=1)).isoformat()

        response = client.post(LIST_URL, payload, format="json")

        assert response.status_code == 400
        assert "hire_date" in response.json()

    @pytest.mark.parametrize("salary", ["0", "-10", "abc"])
    def test_rejects_invalid_salary(self, client, payload, salary):
        payload["salary"] = salary

        response = client.post(LIST_URL, payload, format="json")

        assert response.status_code == 400
        assert "salary" in response.json()

    def test_rejects_unknown_country(self, client, payload):
        payload["country"] = "ZZ"

        response = client.post(LIST_URL, payload, format="json")

        assert response.status_code == 400
        assert "country" in response.json()

    def test_requires_mandatory_fields(self, client):
        response = client.post(LIST_URL, {}, format="json")

        assert response.status_code == 400
        assert set(response.json()) >= {
            "employee_code",
            "first_name",
            "last_name",
            "email",
            "job_title",
            "department",
            "country",
            "hire_date",
            "salary",
        }

    def test_read_only_fields_are_ignored(self, client, payload):
        payload["salary_usd"] = "1.00"
        payload["currency"] = "USD"

        body = client.post(LIST_URL, payload, format="json").json()

        assert body["currency"] == "INR"
        assert body["salary_usd"] != "1.00"


class TestDetail:
    def test_retrieve(self, client):
        employee = EmployeeFactory()
        response = client.get(detail_url(employee.pk))
        assert response.status_code == 200
        assert response.json()["employee_code"] == employee.employee_code

    def test_retrieve_missing_returns_404(self, client):
        assert client.get(detail_url(999_999)).status_code == 404

    def test_patch_salary_updates_usd_value(self, client):
        employee = EmployeeFactory(salary="100000.00")

        response = client.patch(detail_url(employee.pk), {"salary": "120000.00"}, format="json")

        assert response.status_code == 200
        assert response.json()["salary"] == "120000.00"
        assert response.json()["salary_usd"] == "120000.00"

    def test_patch_keeps_own_email_valid(self, client):
        employee = EmployeeFactory(email="me@acme.example")

        response = client.patch(
            detail_url(employee.pk), {"email": "ME@acme.example"}, format="json"
        )

        assert response.status_code == 200

    def test_put_replaces_employee(self, client, payload):
        employee = EmployeeFactory()

        response = client.put(detail_url(employee.pk), payload, format="json")

        assert response.status_code == 200
        employee.refresh_from_db()
        assert employee.country_id == "IN"
        assert employee.salary == Decimal("1850000.00")

    def test_delete(self, client):
        employee = EmployeeFactory()

        response = client.delete(detail_url(employee.pk))

        assert response.status_code == 204
        assert not Employee.objects.filter(pk=employee.pk).exists()


class TestLookups:
    def test_returns_distinct_sorted_departments_job_titles_and_employment_types(self, client):
        EmployeeFactory(department="Sales", job_title="Account Executive")
        EmployeeFactory(department="Engineering", job_title="Software Engineer")
        EmployeeFactory(department="Engineering", job_title="Software Engineer")

        body = client.get(reverse("lookups")).json()

        assert body["departments"] == ["Engineering", "Sales"]
        assert body["job_titles"] == ["Account Executive", "Software Engineer"]
        assert {"value": "full_time", "label": "Full-time"} in body["employment_types"]
