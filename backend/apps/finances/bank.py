"""Endpoints de leitura do banco via Pluggy (MeuPluggy — só GET, sem escrita).

Tudo passa pelo nosso backend: as credenciais ficam no servidor, nunca no app.
"""
import requests
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.finances import pluggy


def not_configured_response():
    return Response(
        {
            "configured": False,
            "detail": "Pluggy não configurada. Preencha PLUGGY_CLIENT_ID, "
            "PLUGGY_CLIENT_SECRET e PLUGGY_ITEM_ID no ambiente.",
        },
        status=200,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def bank_status(request):
    """Diz se está configurado e como está a conexão MeuPluggy."""
    if not pluggy.configured():
        return not_configured_response()
    try:
        item = pluggy.get_item()
    except requests.RequestException as exc:
        return Response({"configured": True, "error": str(exc)}, status=502)
    return Response({
        "configured": True,
        "item_status": item.get("status"),
        "consent_expires_at": item.get("consentExpiresAt"),
        "error": item.get("error"),
    })


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def bank_accounts(request):
    """Contas bancárias com saldo (corrente, poupança, cartão...)."""
    if not pluggy.configured():
        return not_configured_response()
    try:
        accounts = pluggy.list_accounts()
    except requests.RequestException as exc:
        return Response({"detail": f"Falha ao ler contas na Pluggy: {exc}"}, status=502)
    return Response([
        {
            "id": account.get("id"),
            "name": account.get("name"),
            "type": account.get("type"),
            "subtype": account.get("subtype"),
            "balance": account.get("balance"),
            "currency": account.get("currencyCode"),
        }
        for account in accounts
    ])


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def bank_transactions(request):
    """Últimas transações (opcional: filtrar por ?account_id=)."""
    if not pluggy.configured():
        return not_configured_response()
    try:
        transactions = pluggy.list_transactions(account_id=request.query_params.get("account_id"))
    except requests.RequestException as exc:
        return Response({"detail": f"Falha ao ler transações na Pluggy: {exc}"}, status=502)
    return Response([
        {
            "id": tx.get("id"),
            "date": tx.get("date"),
            "description": tx.get("description"),
            "amount": tx.get("amount"),
            "type": tx.get("type"),
            "category": tx.get("category"),
            "account_id": tx.get("accountId"),
        }
        for tx in transactions
    ])
