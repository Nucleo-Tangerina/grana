"""Admin do Django: painel web pronto pra conferir/editar os dados pelo PC."""
from django.contrib import admin

from apps.finances.models import Bill, Income, IncomeSource, RecurringRule


@admin.register(IncomeSource)
class IncomeSourceAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "color", "day_of_month", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name",)


@admin.register(Income)
class IncomeAdmin(admin.ModelAdmin):
    list_display = ("source", "owner", "ref_month", "expected_amount", "received_amount", "received_at")
    list_filter = ("source", "ref_month")
    readonly_fields = ("created_at", "updated_at")


@admin.register(Bill)
class BillAdmin(admin.ModelAdmin):
    list_display = ("title", "amount", "source", "kind", "status", "due_date", "ref_month", "owner")
    list_filter = ("status", "kind", "source", "ref_month")
    search_fields = ("title", "person")
    readonly_fields = ("created_at", "updated_at")


@admin.register(RecurringRule)
class RecurringRuleAdmin(admin.ModelAdmin):
    list_display = ("title", "amount", "due_day", "source", "owner", "is_active")
    list_filter = ("is_active", "source")
    search_fields = ("title", "person")
