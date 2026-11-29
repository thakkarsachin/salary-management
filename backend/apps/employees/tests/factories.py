from datetime import date
from decimal import Decimal

import factory

from apps.employees.models import Employee, EmploymentType
from apps.geography.models import Country


class EmployeeFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Employee

    employee_code = factory.Sequence(lambda n: f"EMP-{n:06d}")
    first_name = factory.Faker("first_name")
    last_name = factory.Faker("last_name")
    email = factory.Sequence(lambda n: f"employee{n}@acme.example")
    job_title = "Software Engineer"
    department = "Engineering"
    country = factory.LazyFunction(lambda: Country.objects.get(code="US"))
    employment_type = EmploymentType.FULL_TIME
    hire_date = date(2022, 1, 10)
    salary = Decimal("100000.00")
