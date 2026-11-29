from rest_framework import generics

from .models import Country
from .serializers import CountrySerializer


class CountryListView(generics.ListAPIView):
    """All supported countries with their payroll currency. Small list: not paginated."""

    queryset = Country.objects.select_related("currency").order_by("name")
    serializer_class = CountrySerializer
    pagination_class = None
    filter_backends = []
