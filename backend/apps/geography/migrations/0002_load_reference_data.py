"""Seed currencies and countries so every environment (including tests) has them.

Rates are illustrative and meant to be reviewed by Finance and edited in Django admin.
"""

from decimal import Decimal

from django.db import migrations

CURRENCIES = [
    ("USD", "US Dollar", "1"),
    ("CAD", "Canadian Dollar", "0.73"),
    ("BRL", "Brazilian Real", "0.18"),
    ("GBP", "Pound Sterling", "1.27"),
    ("EUR", "Euro", "1.08"),
    ("INR", "Indian Rupee", "0.012"),
    ("SGD", "Singapore Dollar", "0.74"),
    ("JPY", "Japanese Yen", "0.0067"),
    ("AUD", "Australian Dollar", "0.66"),
]

COUNTRIES = [
    ("US", "United States", "USD"),
    ("CA", "Canada", "CAD"),
    ("BR", "Brazil", "BRL"),
    ("GB", "United Kingdom", "GBP"),
    ("DE", "Germany", "EUR"),
    ("FR", "France", "EUR"),
    ("IN", "India", "INR"),
    ("SG", "Singapore", "SGD"),
    ("JP", "Japan", "JPY"),
    ("AU", "Australia", "AUD"),
]


def load(apps, schema_editor):
    Currency = apps.get_model("geography", "Currency")
    Country = apps.get_model("geography", "Country")
    for code, name, rate in CURRENCIES:
        Currency.objects.update_or_create(
            code=code, defaults={"name": name, "rate_to_usd": Decimal(rate)}
        )
    for code, name, currency in COUNTRIES:
        Country.objects.update_or_create(code=code, defaults={"name": name, "currency_id": currency})


def unload(apps, schema_editor):
    apps.get_model("geography", "Country").objects.filter(code__in=[c[0] for c in COUNTRIES]).delete()
    apps.get_model("geography", "Currency").objects.filter(code__in=[c[0] for c in CURRENCIES]).delete()


class Migration(migrations.Migration):
    dependencies = [("geography", "0001_initial")]
    operations = [migrations.RunPython(load, unload)]
