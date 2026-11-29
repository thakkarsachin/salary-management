import django_filters

from apps.geography.models import Country

from .models import Employee, EmploymentType


class EmployeeFilter(django_filters.FilterSet):
    country = django_filters.ModelChoiceFilter(queryset=Country.objects.all())
    department = django_filters.CharFilter(lookup_expr="iexact")
    job_title = django_filters.CharFilter(lookup_expr="iexact")
    employment_type = django_filters.ChoiceFilter(choices=EmploymentType.choices)
    ordering = django_filters.OrderingFilter(
        fields=(
            ("employee_code", "employee_code"),
            ("last_name", "last_name"),
            ("hire_date", "hire_date"),
            ("salary", "salary"),
            ("salary_usd_value", "salary_usd"),
        )
    )

    class Meta:
        model = Employee
        fields = ["country", "department", "job_title", "employment_type"]
