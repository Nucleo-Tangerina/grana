"""Rotas do app: CRUDs via router + resumo do mês + OCR."""
from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.finances.bank import bank_accounts, bank_status, bank_transactions
from apps.finances.integrations import llm_settings, llm_test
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
    # Open Finance (MeuPluggy — só leitura)
    path("bank/status/", bank_status, name="bank-status"),
    path("bank/accounts/", bank_accounts, name="bank-accounts"),
    path("bank/transactions/", bank_transactions, name="bank-transactions"),
    # Configuração do provedor de OCR
    path("integrations/llm/", llm_settings, name="llm-settings"),
    path("integrations/llm/test/", llm_test, name="llm-test"),
]
