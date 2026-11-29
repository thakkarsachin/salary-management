from django.urls import reverse
from rest_framework.test import APIClient


def test_health_endpoint_reports_ok_and_database_reachable(db):
    response = APIClient().get(reverse("health"))

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_openapi_schema_is_served(db):
    response = APIClient().get(reverse("schema"))

    assert response.status_code == 200
    assert b"ACME Salary Management API" in response.content
