"""Views/ViewSets da API do Grana.

Tudo aqui sempre filtra por `owner=request.user`: o JWT do login define quem
pode ver o quê — ninguém lê nem escreve dado de outra pessoa.
"""
from decimal import Decimal

from django.conf import settings
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.finances.models import Bill, Income, IncomeSource, RecurringRule
from apps.finances.ocr import extract_boleto_data
from apps.finances.serializers import (
    BillSerializer,
    IncomeSerializer,
    IncomeSourceSerializer,
    RecurringRuleSerializer,
)
from apps.finances.utils import current_month, month_length, parse_month


class IncomeSourceViewSet(viewsets.ModelViewSet):
    serializer_class = IncomeSourceSerializer

    def get_queryset(self):
        return IncomeSource.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class IncomeViewSet(viewsets.ModelViewSet):
    serializer_class = IncomeSerializer

    def get_queryset(self):
        qs = Income.objects.filter(owner=self.request.user)
        params = self.request.query_params
        month = parse_month(params.get("month"))
        if month:
            qs = qs.filter(ref_month=month)
        if params.get("source"):
            qs = qs.filter(source_id=params.get("source"))
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class BillViewSet(viewsets.ModelViewSet):
    serializer_class = BillSerializer

    def get_queryset(self):
        qs = Bill.objects.filter(owner=self.request.user)
        params = self.request.query_params
        month = parse_month(params.get("month"))
        if month:
            qs = qs.filter(ref_month=month)
        if params.get("status"):
            qs = qs.filter(status=params.get("status"))
        if params.get("kind"):
            qs = qs.filter(kind=params.get("kind"))
        if params.get("source"):
            qs = qs.filter(source_id=params.get("source"))
        return qs

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=True, methods=["post"])
    def pay(self, request, pk=None):
        """Um toque: marca como pago; de novo, volta pra pendente."""
        bill = self.get_object()
        if bill.status == Bill.Status.PAGO:
            bill.status = Bill.Status.PENDENTE
            bill.paid_at = None
        else:
            bill.status = Bill.Status.PAGO
            bill.paid_at = timezone.localdate()
        bill.save(update_fields=["status", "paid_at", "updated_at"])
        return Response(self.get_serializer(bill).data)


class RecurringRuleViewSet(viewsets.ModelViewSet):
    serializer_class = RecurringRuleSerializer

    def get_queryset(self):
        return RecurringRule.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @action(detail=False, methods=["post"], url_path="generate")
    def generate(self, request):
        """Gera as contas do mês a partir das regras ativas.

        Idempotente: pode chamar quantas vezes quiser — cada regra só cria
        uma conta por mês (a trava é o par recurring_rule + ref_month).
        """
        month = parse_month(request.data.get("month")) or current_month()
        rules = RecurringRule.objects.filter(owner=request.user, is_active=True)
        created = 0
        for rule in rules:
            defaults = {
                "title": rule.title,
                "amount": rule.amount,
                "source": rule.source,
                "kind": rule.kind,
                "person": rule.person,
                "pix_key": rule.pix_key,
            }
            if rule.due_day:
                # Ex.: regra "dia 31" em fevereiro vira dia 28/29.
                defaults["due_date"] = month.replace(day=min(rule.due_day, month_length(month)))
            _, was_created = Bill.objects.get_or_create(
                owner=request.user,
                recurring_rule=rule,
                ref_month=month,
                defaults=defaults,
            )
            if was_created:
                created += 1

        # Também garante os recebimentos previstos do mês: copia do mês
        # anterior as fontes que ainda não têm previsto neste mês (o valor
        # só não vem marcado como recebido — isso você confirma no app).
        if month.month == 1:
            previous_month = month.replace(year=month.year - 1, month=12)
        else:
            previous_month = month.replace(month=month.month - 1)
        incomes_created = 0
        previous_incomes = Income.objects.filter(owner=request.user, ref_month=previous_month)
        for previous in previous_incomes:
            _, was_created = Income.objects.get_or_create(
                owner=request.user,
                source=previous.source,
                ref_month=month,
                defaults={"expected_amount": previous.expected_amount},
            )
            if was_created:
                incomes_created += 1

        return Response({
            "month": month.isoformat(),
            "created": created,
            "incomes_created": incomes_created,
            "active_rules": rules.count(),
        })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def month_summary(request):
    """O resumo da planilha, calculado pelo banco:
    por fonte — previsto, comprometido, já pago e quanto sobrou.
    """
    month = parse_month(request.query_params.get("month")) or current_month()
    sources = IncomeSource.objects.filter(owner=request.user, is_active=True)
    incomes = {i.source_id: i for i in Income.objects.filter(owner=request.user, ref_month=month)}
    bills = Bill.objects.filter(owner=request.user, ref_month=month)

    source_rows = []
    total_committed = total_paid = Decimal("0")
    for source in sources:
        income = incomes.get(source.id)
        source_bills = [b for b in bills if b.source_id == source.id]
        # Fonte sem recebimento previsto e sem contas neste mês não polui o
        # resumo (ex.: 13º, que só entra em novembro/dezembro).
        if income is None and not source_bills:
            continue
        source_bills = [b for b in bills if b.source_id == source.id]
        # Fonte sem recebimento previsto e sem contas neste mês não polui o
        # resumo (ex.: 13º, que só entra em novembro/dezembro).
        if income is None and not source_bills:
            continue
        expected = income.expected_amount if income else Decimal("0")
        received = Decimal("0")
        if income and income.received_amount:
            received = income.received_amount
        committed = sum((b.amount or Decimal("0") for b in source_bills), Decimal("0"))
        paid = sum(
            (b.amount or Decimal("0") for b in source_bills if b.status == Bill.Status.PAGO),
            Decimal("0"),
        )
        total_committed += committed
        total_paid += paid
        source_rows.append({
            "id": source.id,
            "name": source.name,
            "color": source.color,
            "logo_url": request.build_absolute_uri(source.logo.url) if source.logo else None,
            "expected": expected,
            "received": received,
            "committed": committed,
            "paid": paid,
            "remaining_after_committed": expected - committed,
            "remaining_after_paid": expected - paid,
        })

    for row in source_rows:
        row["committed_pct"] = (
            round(float(row["committed"] / total_committed * 100), 1) if total_committed else 0.0
        )

    total_expected = sum((row["expected"] for row in source_rows), Decimal("0"))
    return Response({
        "month": month.isoformat(),
        "sources": source_rows,
        "totals": {
            "expected": total_expected,
            "committed": total_committed,
            "paid": total_paid,
            "unpaid": total_committed - total_paid,
            "paid_pct": round(float(total_paid / total_committed * 100), 1) if total_committed else 0.0,
            "remaining_after_paid": total_expected - total_paid,
        },
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def ocr_boleto(request):
    """Recebe a foto de um boleto e devolve os dados extraídos pelo Gemini.

    Requer GEMINI_API_KEY no ambiente; o app confirma os dados antes de salvar.
    """
    if not settings.GEMINI_API_KEY:
        return Response(
            {"detail": "OCR desativado: defina GEMINI_API_KEY no ambiente."},
            status=503,
        )
    image = request.FILES.get("image")
    if image is None:
        return Response({"detail": 'Envie o campo "image" com a foto do boleto.'}, status=400)
    if image.size > 6 * 1024 * 1024:
        return Response({"detail": "Imagem muito grande (máx. 6 MB)."}, status=413)
    try:
        data = extract_boleto_data(
            image.read(),
            image.content_type or "image/jpeg",
            settings.GEMINI_API_KEY,
            settings.GEMINI_MODEL,
        )
    except Exception as exc:
        return Response({"detail": f"Falha no OCR: {exc}"}, status=502)
    return Response(data)
