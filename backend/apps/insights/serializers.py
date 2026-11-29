"""Query-param validation and response shapes (also drive the OpenAPI schema)."""

from rest_framework import serializers

from apps.geography.models import Country


def _money(**kwargs):
    return serializers.DecimalField(max_digits=18, decimal_places=2, **kwargs)


class CountryParamSerializer(serializers.Serializer):
    country = serializers.PrimaryKeyRelatedField(
        queryset=Country.objects.select_related("currency")
    )


class OptionalCountryParamSerializer(serializers.Serializer):
    country = serializers.PrimaryKeyRelatedField(
        queryset=Country.objects.all(), required=False, allow_null=True
    )


class SummarySerializer(serializers.Serializer):
    headcount = serializers.IntegerField()
    total_payroll_usd = _money()
    avg_salary_usd = _money(allow_null=True)
    median_salary_usd = _money(allow_null=True)
    country_count = serializers.IntegerField()
    department_count = serializers.IntegerField()


class CountryStatsSerializer(serializers.Serializer):
    country = serializers.CharField()
    country_name = serializers.CharField()
    currency = serializers.CharField()
    headcount = serializers.IntegerField()
    min_salary = _money()
    max_salary = _money()
    avg_salary = _money()
    median_salary = _money()
    avg_salary_usd = _money()
    total_payroll_usd = _money()


class CountryStatsResponseSerializer(serializers.Serializer):
    results = CountryStatsSerializer(many=True)


class JobTitleStatsSerializer(serializers.Serializer):
    job_title = serializers.CharField()
    headcount = serializers.IntegerField()
    min_salary = _money()
    max_salary = _money()
    avg_salary = _money()
    median_salary = _money()


class JobTitleStatsResponseSerializer(serializers.Serializer):
    country = serializers.CharField()
    currency = serializers.CharField()
    results = JobTitleStatsSerializer(many=True)


class DepartmentStatsSerializer(serializers.Serializer):
    department = serializers.CharField()
    headcount = serializers.IntegerField()
    avg_salary_usd = _money()
    median_salary_usd = _money()
    total_payroll_usd = _money()


class DepartmentStatsResponseSerializer(serializers.Serializer):
    country = serializers.CharField(allow_null=True)
    results = DepartmentStatsSerializer(many=True)
