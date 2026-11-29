"""Generate realistic dummy employees for demos and load checks.

Salaries start from a USD band per job title, are scaled by a per-country cost factor and
converted into local currency, so cross-country insights look plausible.
"""

import random
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal

from django.utils.text import slugify
from faker import Faker

from apps.geography.models import Country

from .models import Employee, EmploymentType

EMAIL_DOMAIN = "acme.example"

# job title -> (min, max) annual USD salary in the US market
JOB_BANDS: dict[str, dict[str, tuple[int, int]]] = {
    "Engineering": {
        "Software Engineer": (95_000, 150_000),
        "Senior Software Engineer": (140_000, 200_000),
        "Staff Engineer": (185_000, 260_000),
        "Engineering Manager": (170_000, 240_000),
        "QA Engineer": (75_000, 120_000),
        "DevOps Engineer": (105_000, 165_000),
        "Data Scientist": (115_000, 180_000),
    },
    "Product": {
        "Product Manager": (120_000, 185_000),
        "Senior Product Manager": (150_000, 215_000),
        "Product Designer": (95_000, 150_000),
    },
    "Sales": {
        "Sales Development Representative": (50_000, 75_000),
        "Account Executive": (75_000, 130_000),
        "Sales Manager": (115_000, 175_000),
    },
    "Marketing": {
        "Marketing Specialist": (60_000, 95_000),
        "Content Strategist": (65_000, 100_000),
        "Marketing Manager": (100_000, 150_000),
    },
    "Customer Support": {
        "Support Specialist": (42_000, 62_000),
        "Support Team Lead": (60_000, 85_000),
    },
    "Finance": {
        "Accountant": (65_000, 95_000),
        "Financial Analyst": (75_000, 115_000),
        "Finance Manager": (115_000, 165_000),
    },
    "Human Resources": {
        "HR Generalist": (55_000, 85_000),
        "Recruiter": (60_000, 95_000),
        "HR Business Partner": (90_000, 135_000),
    },
    "Operations": {
        "Operations Analyst": (60_000, 90_000),
        "Office Manager": (50_000, 75_000),
    },
}

# Share of headcount per department (sums to 1).
DEPARTMENT_WEIGHTS = {
    "Engineering": 0.35,
    "Product": 0.07,
    "Sales": 0.16,
    "Marketing": 0.07,
    "Customer Support": 0.15,
    "Finance": 0.06,
    "Human Resources": 0.05,
    "Operations": 0.09,
}


@dataclass(frozen=True)
class CountryProfile:
    weight: float  # share of headcount
    cost_factor: float  # pay level relative to the US
    locale: str  # Faker locale for names
    round_to: int = 100  # round local salary to a sensible unit


COUNTRY_PROFILES: dict[str, CountryProfile] = {
    "US": CountryProfile(0.30, 1.00, "en_US"),
    "IN": CountryProfile(0.22, 0.28, "en_IN", 1_000),
    "GB": CountryProfile(0.10, 0.80, "en_GB"),
    "DE": CountryProfile(0.08, 0.82, "de_DE"),
    "CA": CountryProfile(0.07, 0.82, "en_CA"),
    "FR": CountryProfile(0.05, 0.72, "fr_FR"),
    "BR": CountryProfile(0.06, 0.35, "pt_BR"),
    "SG": CountryProfile(0.04, 0.85, "en_US"),
    "JP": CountryProfile(0.04, 0.70, "ja_JP", 10_000),
    "AU": CountryProfile(0.04, 0.85, "en_AU"),
}
DEFAULT_PROFILE = CountryProfile(0.02, 0.75, "en_US")

EMPLOYMENT_TYPE_WEIGHTS = {
    EmploymentType.FULL_TIME: 0.85,
    EmploymentType.PART_TIME: 0.08,
    EmploymentType.CONTRACTOR: 0.07,
}
PART_TIME_FACTOR = 0.55
MAX_TENURE_DAYS = 12 * 365


class EmployeeGenerator:
    """Deterministic for a given ``seed``; produces unsaved ``Employee`` instances."""

    def __init__(
        self, countries: Sequence[Country], seed: int | None = None, today: date | None = None
    ):
        if not countries:
            raise ValueError("At least one country is required.")
        self.rng = random.Random(seed)
        self.today = today or date.today()
        self.countries = list(countries)
        self.profiles = [COUNTRY_PROFILES.get(c.code, DEFAULT_PROFILE) for c in self.countries]
        self.country_weights = [p.weight for p in self.profiles]
        self._fakers: dict[str, Faker] = {}
        self._seed = seed

    def _faker(self, locale: str) -> Faker:
        if locale not in self._fakers:
            fake = Faker(locale)
            fake.seed_instance(self._seed)
            self._fakers[locale] = fake
        return self._fakers[locale]

    def _name(self, locale: str) -> tuple[str, str]:
        fake = self._faker(locale)
        if hasattr(fake, "first_romanized_name"):  # e.g. ja_JP: use Latin script
            return fake.first_romanized_name(), fake.last_romanized_name()
        return fake.first_name(), fake.last_name()

    def _salary(self, band: tuple[int, int], profile: CountryProfile, country: Country, emp_type):
        usd = self.rng.uniform(*band) * profile.cost_factor
        if emp_type == EmploymentType.PART_TIME:
            usd *= PART_TIME_FACTOR
        local = Decimal(str(usd)) / country.currency.rate_to_usd
        rounded = int(local / profile.round_to) * profile.round_to
        return Decimal(max(rounded, profile.round_to)).quantize(Decimal("0.01"))

    def generate(self, count: int, start: int = 1) -> Iterator[Employee]:
        departments = list(DEPARTMENT_WEIGHTS)
        dept_weights = list(DEPARTMENT_WEIGHTS.values())
        emp_types = list(EMPLOYMENT_TYPE_WEIGHTS)
        emp_type_weights = list(EMPLOYMENT_TYPE_WEIGHTS.values())

        for number in range(start, start + count):
            index = self.rng.choices(range(len(self.countries)), weights=self.country_weights)[0]
            country, profile = self.countries[index], self.profiles[index]
            department = self.rng.choices(departments, weights=dept_weights)[0]
            job_title, band = self.rng.choice(list(JOB_BANDS[department].items()))
            emp_type = self.rng.choices(emp_types, weights=emp_type_weights)[0]
            first, last = self._name(profile.locale)
            local_part = ".".join(filter(None, (slugify(first), slugify(last)))) or "employee"

            yield Employee(
                employee_code=f"EMP-{number:06d}",
                first_name=first,
                last_name=last,
                email=f"{local_part}.{number}@{EMAIL_DOMAIN}",
                job_title=job_title,
                department=department,
                country=country,
                employment_type=emp_type,
                hire_date=self.today - timedelta(days=self.rng.randint(0, MAX_TENURE_DAYS)),
                salary=self._salary(band, profile, country, emp_type),
            )
