from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from apps.core.pagination import StandardPagination


def _paginate(query: str, items: list[int]):
    paginator = StandardPagination()
    request = Request(APIRequestFactory().get(f"/items/{query}"))
    page = paginator.paginate_queryset(items, request)
    return paginator, page


def test_default_page_size_is_25():
    paginator, page = _paginate("", list(range(100)))
    assert len(page) == 25


def test_client_can_choose_page_size():
    paginator, page = _paginate("?page_size=50", list(range(100)))
    assert len(page) == 50


def test_page_size_is_capped_at_100():
    paginator, page = _paginate("?page_size=1000", list(range(500)))
    assert len(page) == 100


def test_response_contains_count_and_links():
    paginator, page = _paginate("?page=2", list(range(60)))
    data = paginator.get_paginated_response(page).data
    assert data["count"] == 60
    assert data["next"] is not None
    assert data["previous"] is not None
    assert data["results"] == list(range(25, 50))
