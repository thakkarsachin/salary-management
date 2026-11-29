from decimal import Decimal

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.employees.tests.factories import EmployeeFactory
from apps.geography.models import Country

pytestmark = pytest.mark.django_db


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def org():
    us, india = Country.objects.get(code="US"), Country.objects.get(code="IN")
    EmployeeFactory(country=us, salary=Decimal("100000"), job_title="Engineer")
    EmployeeFactory(country=us, salary=Decimal("200000"), job_title="Engineer")
    EmployeeFactory(country=india, salary=Decimal("1500000"), department="Sales")


def test_summary(client, org):
    body = client.get(reverse("insights-summary")).json()

    assert body["headcount"] == 3
    assert body["country_count"] == 2
    assert body["median_salary_usd"] == "100000.00", "money is serialised as strings"


def test_summary_on_empty_org(client):
    body = client.get(reverse("insights-summary")).json()
    assert body["headcount"] == 0
    assert body["avg_salary_usd"] is None


def test_by_country(client, org):
    body = client.get(reverse("insights-by-country")).json()

    assert [r["country"] for r in body["results"]] == ["US", "IN"]
    assert body["results"][0]["avg_salary"] == "150000.00"
    assert body["results"][1]["currency"] == "INR"


def test_by_job_title_requires_country(client):
    response = client.get(reverse("insights-by-job-title"))
    assert response.status_code == 400
    assert "country" in response.json()


def test_by_job_title_rejects_unknown_country(client):
    response = client.get(reverse("insights-by-job-title"), {"country": "ZZ"})
    assert response.status_code == 400


def test_by_job_title(client, org):
    body = client.get(reverse("insights-by-job-title"), {"country": "US"}).json()

    assert body["country"] == "US"
    assert body["currency"] == "USD"
    assert body["results"] == [
        {
            "job_title": "Engineer",
            "headcount": 2,
            "min_salary": "100000.00",
            "max_salary": "200000.00",
            "avg_salary": "150000.00",
            "median_salary": "150000.00",
        }
    ]


def test_by_department_org_wide_and_filtered(client, org):
    url = reverse("insights-by-department")

    all_rows = client.get(url).json()
    india_rows = client.get(url, {"country": "IN"}).json()

    assert all_rows["country"] is None
    assert [r["department"] for r in all_rows["results"]] == ["Engineering", "Sales"]
    assert india_rows["country"] == "IN"
    assert [r["department"] for r in india_rows["results"]] == ["Sales"]


def test_by_department_rejects_unknown_country(client):
    assert client.get(reverse("insights-by-department"), {"country": "ZZ"}).status_code == 400


@pytest.mark.parametrize(
    "name", ["insights-summary", "insights-by-country", "insights-by-department"]
)
def test_insight_queries_are_bounded(client, org, django_assert_max_num_queries, name):
    with django_assert_max_num_queries(3):
        client.get(reverse(name))
