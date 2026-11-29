from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from . import selectors
from .serializers import (
    CountryParamSerializer,
    CountryStatsResponseSerializer,
    DepartmentStatsResponseSerializer,
    JobTitleStatsResponseSerializer,
    OptionalCountryParamSerializer,
    SummarySerializer,
)

COUNTRY_PARAM = OpenApiParameter("country", str, description="ISO 3166-1 alpha-2 code")
REQUIRED_COUNTRY_PARAM = OpenApiParameter(
    "country", str, required=True, description="ISO 3166-1 alpha-2 code"
)


class SummaryView(APIView):
    @extend_schema(responses=SummarySerializer)
    def get(self, request):
        return Response(SummarySerializer(selectors.org_summary()).data)


class ByCountryView(APIView):
    @extend_schema(responses=CountryStatsResponseSerializer)
    def get(self, request):
        data = {"results": selectors.salary_stats_by_country()}
        return Response(CountryStatsResponseSerializer(data).data)


class ByJobTitleView(APIView):
    @extend_schema(
        parameters=[REQUIRED_COUNTRY_PARAM],
        responses=JobTitleStatsResponseSerializer,
    )
    def get(self, request):
        params = CountryParamSerializer(data=request.query_params)
        params.is_valid(raise_exception=True)
        country = params.validated_data["country"]
        data = {
            "country": country.code,
            "currency": country.currency_id,
            "results": selectors.salary_stats_by_job_title(country_code=country.code),
        }
        return Response(JobTitleStatsResponseSerializer(data).data)


class ByDepartmentView(APIView):
    @extend_schema(parameters=[COUNTRY_PARAM], responses=DepartmentStatsResponseSerializer)
    def get(self, request):
        params = OptionalCountryParamSerializer(data=request.query_params)
        params.is_valid(raise_exception=True)
        country = params.validated_data.get("country")
        code = country.code if country else None
        data = {"country": code, "results": selectors.salary_stats_by_department(code)}
        return Response(DepartmentStatsResponseSerializer(data).data)
