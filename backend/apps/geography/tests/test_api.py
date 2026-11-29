import pytest
from django.urls import reverse
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_list_countries_returns_all_with_currency_sorted_by_name():
    response = APIClient().get(reverse("country-list"))

    assert response.status_code == 200
    body = response.json()
    assert isinstance(body, list), "country list is small and intentionally unpaginated"
    names = [c["name"] for c in body]
    assert names == sorted(names)
    india = next(c for c in body if c["code"] == "IN")
    assert india == {
        "code": "IN",
        "name": "India",
        "currency": "INR",
        "currency_name": "Indian Rupee",
        "rate_to_usd": india["rate_to_usd"],
    }
    assert float(india["rate_to_usd"]) > 0


@pytest.mark.django_db
def test_countries_endpoint_is_read_only():
    response = APIClient().post(reverse("country-list"), {"code": "XX", "name": "X"})
    assert response.status_code == 405
