from decimal import Decimal

import pytest
from django.db import IntegrityError

from apps.geography.models import Country, Currency


@pytest.mark.django_db
class TestReferenceData:
    def test_reference_countries_are_loaded_by_migration(self):
        codes = set(Country.objects.values_list("code", flat=True))
        assert {"US", "GB", "IN", "DE", "FR", "JP"} <= codes

    def test_every_country_has_a_payroll_currency(self):
        assert not Country.objects.filter(currency__isnull=True).exists()

    def test_usd_rate_is_one(self):
        assert Currency.objects.get(code="USD").rate_to_usd == Decimal("1")

    def test_eurozone_countries_share_a_currency(self):
        assert Country.objects.get(code="DE").currency_id == "EUR"
        assert Country.objects.get(code="FR").currency_id == "EUR"


@pytest.mark.django_db
class TestCurrency:
    def test_to_usd_converts_and_rounds_half_up_to_cents(self):
        currency = Currency(code="XTS", name="Test", rate_to_usd=Decimal("0.012345"))
        assert currency.to_usd(Decimal("1000.00")) == Decimal("12.35")

    def test_rate_must_be_positive(self):
        with pytest.raises(IntegrityError):
            Currency.objects.create(code="XTS", name="Test", rate_to_usd=Decimal("0"))

    def test_str(self):
        assert str(Currency(code="INR", name="Indian Rupee", rate_to_usd=1)) == "INR"


@pytest.mark.django_db
class TestCountry:
    def test_str_is_name(self):
        assert str(Country.objects.get(code="IN")) == "India"

    def test_currency_cannot_be_deleted_while_used_by_a_country(self):
        from django.db.models import ProtectedError

        with pytest.raises(ProtectedError):
            Currency.objects.get(code="INR").delete()
