from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone

from apps.geography.models import Country, Currency


def validate_not_in_future(value):
    if value > timezone.localdate():
        raise ValidationError("Hire date cannot be in the future.")


class EmploymentType(models.TextChoices):
    FULL_TIME = "full_time", "Full-time"
    PART_TIME = "part_time", "Part-time"
    CONTRACTOR = "contractor", "Contractor"


class Employee(models.Model):
    """An employee and their current annual gross base salary in local currency."""

    employee_code = models.CharField(max_length=20, unique=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField(max_length=254)
    job_title = models.CharField(max_length=100)
    department = models.CharField(max_length=100)
    country = models.ForeignKey(Country, on_delete=models.PROTECT, related_name="employees")
    employment_type = models.CharField(
        max_length=20, choices=EmploymentType.choices, default=EmploymentType.FULL_TIME
    )
    hire_date = models.DateField(validators=[validate_not_in_future])
    salary = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
        help_text="Annual gross base salary in the country's currency.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["last_name", "first_name", "id"]
        constraints = [
            models.UniqueConstraint(Lower("email"), name="employee_email_unique_ci"),
            models.CheckConstraint(
                condition=models.Q(salary__gt=0), name="employee_salary_positive"
            ),
        ]
        indexes = [
            models.Index(fields=["last_name", "first_name"]),
            models.Index(fields=["department"]),
            models.Index(fields=["job_title"]),
            models.Index(fields=["country", "job_title"]),
            models.Index(fields=["salary"]),
        ]

    def __str__(self) -> str:
        return f"{self.employee_code} · {self.full_name}"

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"

    @property
    def currency(self) -> Currency:
        return self.country.currency

    @property
    def salary_usd(self) -> Decimal:
        return self.currency.to_usd(self.salary)
