from rest_framework import serializers

from apps.geography.models import Country

from .models import Employee


class EmployeeSerializer(serializers.ModelSerializer):
    country = serializers.PrimaryKeyRelatedField(queryset=Country.objects.all())
    full_name = serializers.CharField(read_only=True)
    country_name = serializers.CharField(source="country.name", read_only=True)
    currency = serializers.CharField(source="country.currency_id", read_only=True)
    salary_usd = serializers.DecimalField(max_digits=18, decimal_places=2, read_only=True)

    class Meta:
        model = Employee
        fields = [
            "id",
            "employee_code",
            "first_name",
            "last_name",
            "full_name",
            "email",
            "job_title",
            "department",
            "country",
            "country_name",
            "currency",
            "employment_type",
            "hire_date",
            "salary",
            "salary_usd",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_email(self, value: str) -> str:
        email = value.strip().lower()
        clash = Employee.objects.filter(email__iexact=email)
        if self.instance is not None:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("An employee with this email already exists.")
        return email
