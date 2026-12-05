"""Testes da API do Grana.

Local:  docker compose run --rm -e POSTGRES_DB= web python manage.py test
CI:     roda com SQLite, sem precisar de container de banco.
"""
import base64
from datetime import date
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework.test import APIClient, APITestCase

from apps.finances.models import Bill, Income, IncomeSource, RecurringRule
from apps.finances.utils import current_month


class ProfileTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("eu", password="senha123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_profile_get_e_patch(self):
        response = self.client.get("/api/profile/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["username"], "eu")

        response = self.client.patch("/api/profile/", {"first_name": "Martins"}, format="json")
        self.assertEqual(response.json()["first_name"], "Martins")

    def test_troca_senha(self):
        response = self.client.post(
            "/api/profile/change-password/",
            {"current_password": "senha123", "new_password": "novaSenhaForte99"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("novaSenhaForte99"))

    def test_troca_senha_atual_errada(self):
        response = self.client.post(
            "/api/profile/change-password/",
            {"current_password": "errada", "new_password": "novaSenhaForte99"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)


class HealthTests(APITestCase):
    def test_health_publico(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")


class AuthTests(APITestCase):
    def test_api_exige_login(self):
        response = self.client.get("/api/bills/")
        self.assertEqual(response.status_code, 401)


class BillTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("eu", password="senha123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.source = IncomeSource.objects.create(owner=self.user, name="Salário")

    def test_conta_fica_soh_do_dono(self):
        bill = Bill.objects.create(
            owner=self.user, title="Aluguel", amount=Decimal("100.00"),
            ref_month=current_month(), source=self.source,
        )
        outro_client = APIClient()
        outro_client.force_authenticate(User.objects.create_user("outro", password="senha123"))

        self.assertEqual(len(outro_client.get("/api/bills/").json()), 0)
        response = outro_client.get(reverse("bills-detail", kwargs={"pk": bill.pk}))
        self.assertEqual(response.status_code, 404)

    def test_pay_toggle(self):
        bill = Bill.objects.create(
            owner=self.user, title="Internet", amount=Decimal("10.00"), ref_month=current_month()
        )
        url = reverse("bills-pay", kwargs={"pk": bill.pk})

        response = self.client.post(url)
        self.assertEqual(response.json()["status"], "pago")
        self.assertIsNotNone(response.json()["paid_at"])

        response = self.client.post(url)
        self.assertEqual(response.json()["status"], "pendente")
        self.assertIsNone(response.json()["paid_at"])

    def test_ref_month_deriva_do_vencimento(self):
        response = self.client.post(
            "/api/bills/", {"title": "Luz", "amount": "50.00", "due_date": "2026-11-10"}
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["ref_month"], "2026-11-01")


class MonthSummaryTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("eu", password="senha123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.source = IncomeSource.objects.create(owner=self.user, name="Salário", color="#123456")
        self.month = current_month()
        Income.objects.create(
            owner=self.user, source=self.source, ref_month=self.month,
            expected_amount=Decimal("5000.00"), received_amount=Decimal("5000.00"),
            received_at=date.today(),
        )

    def test_resumo_por_fonte(self):
        Bill.objects.create(
            owner=self.user, title="A", amount=Decimal("100.00"),
            status=Bill.Status.PAGO, ref_month=self.month, source=self.source,
        )
        Bill.objects.create(
            owner=self.user, title="B", amount=Decimal("200.00"),
            status=Bill.Status.PENDENTE, ref_month=self.month, source=self.source,
        )
        response = self.client.get("/api/month-summary/")
        self.assertEqual(response.status_code, 200)

        row = response.json()["sources"][0]
        self.assertEqual(Decimal(row["expected"]), Decimal("5000.00"))
        self.assertEqual(Decimal(row["committed"]), Decimal("300.00"))
        self.assertEqual(Decimal(row["paid"]), Decimal("100.00"))
        self.assertEqual(Decimal(row["remaining_after_paid"]), Decimal("4900.00"))
        self.assertEqual(Decimal(str(row["committed_pct"])), Decimal("100.0"))

        totals = response.json()["totals"]
        self.assertEqual(Decimal(totals["unpaid"]), Decimal("200.00"))
        self.assertEqual(Decimal(str(totals["paid_pct"])), Decimal("33.3"))


    def test_fonte_sem_movimento_some_do_resumo(self):
        IncomeSource.objects.create(owner=self.user, name="13º")
        response = self.client.get("/api/month-summary/")
        self.assertEqual(response.status_code, 200)
        names = [s["name"] for s in response.json()["sources"]]
        self.assertNotIn("13º", names)
        self.assertEqual(len(response.json()["sources"]), 1)


class SourceTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("eu", password="senha123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def test_crud_fonte(self):
        response = self.client.post("/api/sources/", {"name": "Salário", "color": "#123456", "day_of_month": 5})
        self.assertEqual(response.status_code, 201)
        source_id = response.json()["id"]

        response = self.client.patch(f"/api/sources/{source_id}/", {"day_of_month": 10}, format="json")
        self.assertEqual(response.json()["day_of_month"], 10)

        response = self.client.delete(f"/api/sources/{source_id}/")
        self.assertEqual(response.status_code, 204)
        self.assertEqual(len(self.client.get("/api/sources/").json()), 0)

    def test_upload_logo(self):
        source = IncomeSource.objects.create(owner=self.user, name="Teia")
        png = base64.b64decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        )
        response = self.client.patch(
            f"/api/sources/{source.id}/",
            {"logo": SimpleUploadedFile("teia.png", png, "image/png")},
            format="multipart",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("/media/", response.json()["logo_url"])
        source.refresh_from_db()
        self.assertTrue(source.logo.name.endswith(".png"))


class RecurringGenerateTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user("eu", password="senha123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.source = IncomeSource.objects.create(owner=self.user, name="Salário")
        RecurringRule.objects.create(
            owner=self.user, title="Aluguel", amount=Decimal("50.00"),
            due_day=10, source=self.source,
        )

    def test_gera_contas_uma_vez_soh(self):
        response = self.client.post(
            "/api/recurring-rules/generate/", {"month": "2030-01"}, format="json"
        )
        self.assertEqual(response.json()["created"], 1)

        response = self.client.post(
            "/api/recurring-rules/generate/", {"month": "2030-01"}, format="json"
        )
        self.assertEqual(response.json()["created"], 0)

        self.assertEqual(Bill.objects.count(), 1)
        bill = Bill.objects.get()
        self.assertEqual(bill.due_date, date(2030, 1, 10))
        self.assertEqual(bill.status, Bill.Status.PENDENTE)
