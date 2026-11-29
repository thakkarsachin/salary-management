from decimal import ROUND_HALF_UP, Decimal

from django.core.validators import MinValueValidator
from django.db import models

CENTS = Decimal("0.01")


class Currency(models.Model):
    """ISO 4217 currency with a reviewed conversion rate to USD (1 unit = rate_to_usd USD)."""

    code = models.CharField(max_length=3, primary_key=True)
    name = models.CharField(max_length=64)
    rate_to_usd = models.DecimalField(
        max_digits=12, decimal_places=6, validators=[MinValueValidator(Decimal("0.000001"))]
    )

    class Meta:
        verbose_name_plural = "currencies"
        ordering = ["code"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(rate_to_usd__gt=0), name="currency_rate_positive"
            ),
        ]

    def __str__(self) -> str:
        return self.code

    def to_usd(self, amount: Decimal) -> Decimal:
        return (Decimal(amount) * self.rate_to_usd).quantize(CENTS, rounding=ROUND_HALF_UP)


class Country(models.Model):
    """ISO 3166-1 alpha-2 country; each has exactly one payroll currency."""

    code = models.CharField(max_length=2, primary_key=True)
    name = models.CharField(max_length=64, unique=True)
    currency = models.ForeignKey(Currency, on_delete=models.PROTECT, related_name="countries")

    class Meta:
        verbose_name_plural = "countries"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name
