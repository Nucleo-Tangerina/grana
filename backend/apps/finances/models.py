"""Modelos do Grana: fontes de renda, recebimentos, contas e contas fixas.

O "pulo do gato" da planilha original: cada conta sabe QUAL fonte de renda
a paga — é isso que permite o resumo "quanto sobrou de cada fonte".
"""
import uuid

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStampedModel


class IncomeSource(TimeStampedModel):
    """De onde vem o dinheiro (ex.: Salário, Teia de Saberes, 13º)."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="income_sources"
    )
    name = models.CharField("nome", max_length=100)
    color = models.CharField("cor", max_length=7, default="#2B44C7")
    logo = models.ImageField("logo", upload_to="source_logos/", null=True, blank=True)
    day_of_month = models.PositiveSmallIntegerField(
        "dia previsto de recebimento", null=True, blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(31)],
    )
    is_active = models.BooleanField("ativa", default=True)

    class Meta:
        ordering = ["name"]
        verbose_name = "fonte de renda"
        verbose_name_plural = "fontes de renda"

    def __str__(self):
        return self.name


class Income(TimeStampedModel):
    """Quanto se espera receber de uma fonte num mês (e se já caiu)."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="incomes"
    )
    source = models.ForeignKey(IncomeSource, on_delete=models.CASCADE, related_name="incomes")
    ref_month = models.DateField("mês de referência")  # sempre dia 1
    expected_amount = models.DecimalField("valor previsto", max_digits=10, decimal_places=2)
    received_amount = models.DecimalField("valor recebido", max_digits=10, decimal_places=2, null=True, blank=True)
    received_at = models.DateField("data do recebimento", null=True, blank=True)

    class Meta:
        ordering = ["ref_month", "source__name"]
        verbose_name = "recebimento"
        verbose_name_plural = "recebimentos"
        constraints = [
            models.UniqueConstraint(fields=["owner", "source", "ref_month"], name="unique_income_per_month")
        ]

    @property
    def is_received(self) -> bool:
        return self.received_at is not None

    def __str__(self):
        return f"{self.source.name} — {self.ref_month:%m/%Y}"


class Bill(TimeStampedModel):
    """Conta a pagar: boleto, pix, dinheiro — e qual fonte de renda a paga."""

    class Kind(models.TextChoices):
        PIX = "pix", "Pix"
        BOLETO = "boleto", "Boleto"
        DINHEIRO = "dinheiro", "Dinheiro"
        OUTRO = "outro", "Outro"

    class Status(models.TextChoices):
        PENDENTE = "pendente", "Pendente"
        PAGO = "pago", "Pago"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bills"
    )
    title = models.CharField("título", max_length=120)
    # Nullável de propósito: dá para lançar a conta antes de saber o valor.
    amount = models.DecimalField("valor", max_digits=10, decimal_places=2, null=True, blank=True)
    due_date = models.DateField("vencimento", null=True, blank=True)
    status = models.CharField("status", max_length=10, choices=Status.choices, default=Status.PENDENTE)
    paid_at = models.DateField("pago em", null=True, blank=True)
    source = models.ForeignKey(
        IncomeSource, on_delete=models.SET_NULL, null=True, blank=True, related_name="bills"
    )
    kind = models.CharField("tipo", max_length=10, choices=Kind.choices, default=Kind.OUTRO)
    pix_key = models.TextField("código Pix", null=True, blank=True)
    digitable_line = models.CharField("linha digitável", max_length=60, null=True, blank=True)
    person = models.CharField("pessoa", max_length=120, null=True, blank=True)
    notes = models.TextField("observações", blank=True, default="")
    ref_month = models.DateField("mês de referência")  # sempre dia 1
    recurring_rule = models.ForeignKey(
        "finances.RecurringRule", on_delete=models.SET_NULL, null=True, blank=True, related_name="bills"
    )

    class Meta:
        ordering = ["ref_month", "due_date", "title"]
        verbose_name = "conta"
        verbose_name_plural = "contas"

    @property
    def is_paid(self) -> bool:
        return self.status == self.Status.PAGO

    @property
    def is_overdue(self) -> bool:
        return (
            self.status == self.Status.PENDENTE
            and self.due_date is not None
            and self.due_date < timezone.localdate()
        )

    def __str__(self):
        return f"{self.title} ({self.ref_month:%m/%Y})"


class RecurringRule(TimeStampedModel):
    """Conta fixa (aluguel, luz...) que gera automaticamente as contas do mês."""

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="recurring_rules"
    )
    title = models.CharField("título", max_length=120)
    amount = models.DecimalField("valor", max_digits=10, decimal_places=2, null=True, blank=True)
    due_day = models.PositiveSmallIntegerField(
        "dia do vencimento", null=True, blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(31)],
    )
    source = models.ForeignKey(
        IncomeSource, on_delete=models.SET_NULL, null=True, blank=True, related_name="rules"
    )
    kind = models.CharField("tipo", max_length=10, choices=Bill.Kind.choices, default=Bill.Kind.OUTRO)
    person = models.CharField("pessoa", max_length=120, null=True, blank=True)
    pix_key = models.TextField("código Pix", null=True, blank=True)
    is_active = models.BooleanField("ativa", default=True)

    class Meta:
        ordering = ["title"]
        verbose_name = "conta fixa"
        verbose_name_plural = "contas fixas"

    def __str__(self):
        return self.title


class IntegrationSettings(TimeStampedModel):
    """Configuração do provedor de OCR (chave fica no servidor, singleton pk=1)."""

    PROVIDERS = [
        ("groq", "Groq"),
        ("opencode-go", "OpenCode Go"),
    ]

    provider = models.CharField("provedor", max_length=20, choices=PROVIDERS, default="groq")
    api_key = models.TextField("chave de API", blank=True, default="")
    model = models.CharField("modelo", max_length=120, blank=True, default="")
    base_url = models.URLField("URL do endpoint", max_length=300, blank=True, default="")
    # A Go exige um header de sessão de coding agent (x-opencode-session).
    # Gerado uma vez por instalação e enviado em toda chamada da Go.
    session_id = models.UUIDField(default=uuid.uuid4, editable=False)

    class Meta:
        verbose_name = "integração"
        verbose_name_plural = "integrações"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)
