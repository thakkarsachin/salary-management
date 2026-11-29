from django.contrib import admin

from .models import Employee


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = ["employee_code", "full_name", "job_title", "department", "country", "salary"]
    list_filter = ["country", "employment_type", "department"]
    list_select_related = ["country"]
    search_fields = ["employee_code", "first_name", "last_name", "email"]
