from django.contrib import admin

from .models import Country, Currency


@admin.register(Currency)
class CurrencyAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "rate_to_usd"]
    search_fields = ["code", "name"]


@admin.register(Country)
class CountryAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "currency"]
    list_select_related = ["currency"]
    search_fields = ["code", "name"]
