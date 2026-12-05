"""Serializers DRF — transformam os modelos no JSON que o app Expo consome.

Valores em Decimal vão como string ("900.00") pro app; ele formata em R$.
"""
from rest_framework import serializers

from apps.finances.models import Bill, Income, IncomeSource, RecurringRule
from apps.finances.utils import current_month, first_of_month


class IncomeSourceSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = IncomeSource
        fields = ["id", "name", "color", "logo", "logo_url", "day_of_month", "is_active", "created_at"]
        read_only_fields = ["created_at"]

    def get_logo_url(self, obj):
        if not obj.logo:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.logo.url) if request else obj.logo.url


class IncomeSerializer(serializers.ModelSerializer):
    source_name = serializers.SerializerMethodField()

    class Meta:
        model = Income
        fields = [
            "id", "source", "source_name", "ref_month",
            "expected_amount", "received_amount", "received_at", "created_at",
        ]
        read_only_fields = ["created_at"]

    def get_source_name(self, obj):
        return obj.source.name


class RecurringRuleSerializer(serializers.ModelSerializer):
    source_name = serializers.SerializerMethodField()
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)

    class Meta:
        model = RecurringRule
        fields = [
            "id", "title", "amount", "due_day", "source", "source_name",
            "kind", "kind_display", "person", "pix_key", "is_active", "created_at",
        ]
        read_only_fields = ["created_at"]

    def get_source_name(self, obj):
        return obj.source.name if obj.source else None


class BillSerializer(serializers.ModelSerializer):
    source_name = serializers.SerializerMethodField()
    kind_display = serializers.CharField(source="get_kind_display", read_only=True)
    # Opcional: quando ausente, deriva do vencimento (ou do mês atual) no create().
    ref_month = serializers.DateField(required=False)

    class Meta:
        model = Bill
        fields = [
            "id", "title", "amount", "due_date", "status", "paid_at",
            "source", "source_name", "kind", "kind_display",
            "pix_key", "digitable_line", "person", "notes",
            "ref_month", "recurring_rule", "created_at",
        ]
        read_only_fields = ["created_at"]

    def get_source_name(self, obj):
        return obj.source.name if obj.source else None

    def create(self, validated_data):
        # Mês de referência: explícito > derivado do vencimento > mês atual.
        if not validated_data.get("ref_month"):
            due_date = validated_data.get("due_date")
            validated_data["ref_month"] = first_of_month(due_date) if due_date else current_month()
        return super().create(validated_data)
