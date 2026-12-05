"""Rotas do app: CRUDs via router + resumo do mês + OCR."""
from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.finances.views import (
    BillViewSet,
    IncomeViewSet,
    IncomeSourceViewSet,
    RecurringRuleViewSet,
    month_summary,
    ocr_boleto,
)

router = DefaultRouter()
router.register("sources", IncomeSourceViewSet, basename="sources")
router.register("incomes", IncomeViewSet, basename="incomes")
router.register("bills", BillViewSet, basename="bills")
router.register("recurring-rules", RecurringRuleViewSet, basename="recurring-rules")

urlpatterns = router.urls + [
    path("month-summary/", month_summary, name="month-summary"),
    path("ocr/boleto/", ocr_boleto, name="ocr-boleto"),
]
