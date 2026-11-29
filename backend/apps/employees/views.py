from django.db.models import DecimalField, ExpressionWrapper, F
from django_filters.rest_framework import DjangoFilterBackend
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import filters, serializers, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from .filters import EmployeeFilter
from .models import Employee, EmploymentType
from .serializers import EmployeeSerializer


class EmployeeViewSet(viewsets.ModelViewSet):
    """CRUD for employees, with search, filtering, ordering and pagination."""

    serializer_class = EmployeeSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_class = EmployeeFilter
    search_fields = ["first_name", "last_name", "email", "employee_code"]

    def get_queryset(self):
        return Employee.objects.select_related("country__currency").annotate(
            # Used for ordering across currencies; the response value comes from the model.
            salary_usd_value=ExpressionWrapper(
                F("salary") * F("country__currency__rate_to_usd"),
                output_field=DecimalField(max_digits=18, decimal_places=2),
            )
        )


class LookupsView(APIView):
    """Distinct values for filter dropdowns."""

    @extend_schema(
        responses=inline_serializer(
            "Lookups",
            {
                "departments": serializers.ListField(child=serializers.CharField()),
                "job_titles": serializers.ListField(child=serializers.CharField()),
                "employment_types": serializers.ListField(child=serializers.DictField()),
            },
        )
    )
    def get(self, request):
        def distinct(field: str) -> list[str]:
            return list(Employee.objects.order_by(field).values_list(field, flat=True).distinct())

        return Response(
            {
                "departments": distinct("department"),
                "job_titles": distinct("job_title"),
                "employment_types": [
                    {"value": value, "label": label} for value, label in EmploymentType.choices
                ],
            }
        )
