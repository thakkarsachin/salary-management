from decimal import Decimal

import pytest

from apps.employees.tests.factories import EmployeeFactory
from apps.geography.models import Country
from apps.insights import selectors

pytestmark = pytest.mark.django_db

D = Decimal


@pytest.fixture
def us():
    return Country.objects.get(code="US")


@pytest.fixture
def india():
    return Country.objects.get(code="IN")


@pytest.fixture
def mixed_org(us, india):
    """US: 100k, 200k (Engineering, Sales). IN: 1,000,000 INR in Engineering."""
    EmployeeFactory(country=us, salary=D("100000"), department="Engineering")
    EmployeeFactory(country=us, salary=D("200000"), department="Sales", job_title="AE")
    EmployeeFactory(country=india, salary=D("1000000"), department="Engineering")
    return india.currency.to_usd(D("1000000"))  # USD value of the Indian salary


class TestMedian:
    @pytest.mark.parametrize(
        ("values", "expected"),
        [
            ([D("5")], D("5")),
            ([D("1"), D("3"), D("9")], D("3")),
            ([D("100"), D("200"), D("300"), D("400")], D("250")),
        ],
    )
    def test_median_of_sorted_values(self, values, expected):
        assert selectors.median(values) == expected

    def test_median_of_empty_is_none(self):
        assert selectors.median([]) is None


class TestOrgSummary:
    def test_empty_org(self):
        assert selectors.org_summary() == {
            "headcount": 0,
            "total_payroll_usd": D("0.00"),
            "avg_salary_usd": None,
            "median_salary_usd": None,
            "country_count": 0,
            "department_count": 0,
        }

    def test_summary_normalises_to_usd(self, mixed_org):
        india_usd = mixed_org
        summary = selectors.org_summary()

        assert summary["headcount"] == 3
        assert summary["total_payroll_usd"] == D("300000.00") + india_usd
        assert summary["avg_salary_usd"] == ((D("300000") + india_usd) / 3).quantize(D("0.01"))
        assert summary["median_salary_usd"] == D("100000.00")
        assert summary["country_count"] == 2
        assert summary["department_count"] == 2


class TestByCountry:
    def test_stats_per_country_in_local_currency_and_usd(self, mixed_org):
        india_usd = mixed_org
        rows = selectors.salary_stats_by_country()

        assert [r["country"] for r in rows] == ["US", "IN"], "ordered by headcount desc"
        us_row, in_row = rows
        assert us_row == {
            "country": "US",
            "country_name": "United States",
            "currency": "USD",
            "headcount": 2,
            "min_salary": D("100000.00"),
            "max_salary": D("200000.00"),
            "avg_salary": D("150000.00"),
            "median_salary": D("150000.00"),
            "avg_salary_usd": D("150000.00"),
            "total_payroll_usd": D("300000.00"),
        }
        assert in_row["currency"] == "INR"
        assert in_row["median_salary"] == D("1000000.00")
        assert in_row["avg_salary_usd"] == india_usd

    def test_countries_without_employees_are_omitted(self, us):
        EmployeeFactory(country=us)
        assert [r["country"] for r in selectors.salary_stats_by_country()] == ["US"]


class TestByJobTitle:
    def test_stats_per_job_title_within_country_only(self, us, india):
        for salary in ("100", "200", "300", "400"):
            EmployeeFactory(country=us, job_title="Engineer", salary=D(salary))
        EmployeeFactory(country=us, job_title="Analyst", salary=D("50"))
        EmployeeFactory(country=india, job_title="Engineer", salary=D("999999"))

        rows = selectors.salary_stats_by_job_title(country_code="US")

        assert rows == [
            {
                "job_title": "Analyst",
                "headcount": 1,
                "min_salary": D("50.00"),
                "max_salary": D("50.00"),
                "avg_salary": D("50.00"),
                "median_salary": D("50.00"),
            },
            {
                "job_title": "Engineer",
                "headcount": 4,
                "min_salary": D("100.00"),
                "max_salary": D("400.00"),
                "avg_salary": D("250.00"),
                "median_salary": D("250.00"),
            },
        ]

    def test_unknown_or_empty_country_returns_no_rows(self):
        assert selectors.salary_stats_by_job_title(country_code="JP") == []


class TestByDepartment:
    def test_org_wide_department_stats_in_usd(self, mixed_org):
        india_usd = mixed_org
        rows = selectors.salary_stats_by_department()

        assert [r["department"] for r in rows] == ["Engineering", "Sales"]
        eng = rows[0]
        assert eng["headcount"] == 2
        assert eng["total_payroll_usd"] == D("100000.00") + india_usd
        assert eng["avg_salary_usd"] == ((D("100000") + india_usd) / 2).quantize(D("0.01"))
        assert eng["median_salary_usd"] == eng["avg_salary_usd"]

    def test_can_be_filtered_by_country(self, mixed_org):
        rows = selectors.salary_stats_by_department(country_code="IN")
        assert [(r["department"], r["headcount"]) for r in rows] == [("Engineering", 1)]
