"""Carrega um mês de dados (fontes, recebimentos, contas e regras) de um JSON.

Uso:
    python manage.py seed                          # usa seed_demo.json (dados fictícios)
    python manage.py seed --arquivo dados_pessoais.json
    python manage.py seed --arquivo dados_pessoais.json --force

O arquivo dados_pessoais.json fica FORA do git (.gitignore): o repositório é
público, então seus dados financeiros reais nunca devem ser commitados.
"""
import json
import os
from datetime import date
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.finances.models import Bill, Income, IncomeSource, RecurringRule
from apps.finances.utils import parse_month


def ensure_superuser(stdout):
    User = get_user_model()
    username = os.environ.get("DJANGO_SUPERUSER_USERNAME", "martins")
    user, created = User.objects.get_or_create(
        username=username,
        defaults={
            "email": os.environ.get("DJANGO_SUPERUSER_EMAIL", f"{username}@exemplo.com"),
            "is_staff": True,
            "is_superuser": True,
        },
    )
    if created:
        user.set_password(os.environ.get("DJANGO_SUPERUSER_PASSWORD", "grana123"))
        user.save()
        stdout.write(f'Superuser "{username}" criado — troque a senha em produção.')
    else:
        stdout.write(f'Superuser "{username}" já existia.')
    return user


class Command(BaseCommand):
    help = "Popula o banco com fontes/recebimentos/contas/regras de um arquivo JSON."

    def add_arguments(self, parser):
        parser.add_argument(
            "--arquivo", default="seed_demo.json",
            help="Caminho do JSON (relativo à pasta do backend, ou absoluto)",
        )
        parser.add_argument(
            "--force", action="store_true",
            help="Apaga os dados financeiros do usuário antes de recriar",
        )

    def handle(self, *args, **options):
        user = ensure_superuser(self.stdout)

        path = Path(options["arquivo"])
        if not path.is_absolute():
            path = settings.BASE_DIR / path
        if not path.exists():
            raise CommandError(f"Arquivo não encontrado: {path}")
        data = json.loads(path.read_text(encoding="utf-8"))

        if options["force"]:
            Bill.objects.filter(owner=user).delete()
            Income.objects.filter(owner=user).delete()
            RecurringRule.objects.filter(owner=user).delete()
            IncomeSource.objects.filter(owner=user).delete()
            self.stdout.write("Dados antigos removidos (--force).")
        elif IncomeSource.objects.filter(owner=user).exists():
            self.stdout.write("Dados já existem — nada feito. Use --force para recriar.")
            return

        ref_month = parse_month(data.get("ref_month"))
        bills = data.get("bills", [])
        rules = data.get("recurring_rules", [])

        with transaction.atomic():
            sources = {}
            for item in data.get("sources", []):
                sources[item["key"]] = IncomeSource.objects.create(
                    owner=user,
                    name=item["name"],
                    color=item.get("color", "#2B44C7"),
                    day_of_month=item.get("day_of_month"),
                )
            for item in data.get("incomes", []):
                Income.objects.create(
                    owner=user,
                    source=sources[item["source"]],
                    ref_month=ref_month,
                    expected_amount=Decimal(str(item["expected_amount"])),
                    received_amount=Decimal(str(item["received_amount"])) if item.get("received_amount") else None,
                    received_at=date.fromisoformat(item["received_at"]) if item.get("received_at") else None,
                )
            for item in bills:
                Bill.objects.create(
                    owner=user,
                    title=item["title"],
                    amount=Decimal(str(item["amount"])) if item.get("amount") else None,
                    status=item.get("status", Bill.Status.PENDENTE),
                    source=sources.get(item.get("source")),
                    kind=item.get("kind", Bill.Kind.OUTRO),
                    person=item.get("person"),
                    ref_month=ref_month,
                    due_date=date.fromisoformat(item["due_date"]) if item.get("due_date") else None,
                )
            for item in rules:
                RecurringRule.objects.create(
                    owner=user,
                    title=item["title"],
                    amount=Decimal(str(item["amount"])) if item.get("amount") else None,
                    source=sources.get(item.get("source")),
                    due_day=item.get("due_day"),
                    kind=item.get("kind", Bill.Kind.OUTRO),
                )

        self.stdout.write(self.style.SUCCESS(
            f"Pronto: {len(sources)} fontes, {len(data.get('incomes', []))} recebimentos, "
            f"{len(bills)} contas e {len(rules)} regras fixas ({path.name})."
        ))
