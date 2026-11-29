from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import EmployeeViewSet, LookupsView

router = DefaultRouter(trailing_slash=True)
router.include_root_view = False
router.register("employees", EmployeeViewSet, basename="employee")

urlpatterns = [
    path("lookups/", LookupsView.as_view(), name="lookups"),
    *router.urls,
]
