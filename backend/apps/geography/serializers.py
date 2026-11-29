from rest_framework import serializers

from .models import Country


class CountrySerializer(serializers.ModelSerializer):
    currency = serializers.CharField(source="currency_id", read_only=True)
    currency_name = serializers.CharField(source="currency.name", read_only=True)
    rate_to_usd = serializers.DecimalField(
        source="currency.rate_to_usd", max_digits=12, decimal_places=6, read_only=True
    )

    class Meta:
        model = Country
        fields = ["code", "name", "currency", "currency_name", "rate_to_usd"]
