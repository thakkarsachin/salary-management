from django.urls import path

from . import views

urlpatterns = [
    path("insights/summary/", views.SummaryView.as_view(), name="insights-summary"),
    path("insights/by-country/", views.ByCountryView.as_view(), name="insights-by-country"),
    path("insights/by-job-title/", views.ByJobTitleView.as_view(), name="insights-by-job-title"),
    path(
        "insights/by-department/", views.ByDepartmentView.as_view(), name="insights-by-department"
    ),
]
