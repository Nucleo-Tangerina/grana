"""Configuração e teste do provedor de OCR (aba Integração do app)."""
import requests
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.finances.models import IntegrationSettings
from apps.finances.ocr import build_headers, current_config


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def llm_settings(request):
    integration = IntegrationSettings.get_solo()

    if request.method == "POST":
        integration.provider = request.data.get("provider", integration.provider)
        if "api_key" in request.data:
            integration.api_key = request.data["api_key"].strip()
        integration.model = request.data.get("model", integration.model).strip()
        integration.base_url = request.data.get("base_url", integration.base_url).strip()
        integration.save()

    return Response({
        "provider": integration.provider,
        "model": integration.model,
        "base_url": integration.base_url,
        "has_key": bool(integration.api_key),
        # Nunca devolvemos a chave — só os 4 últimos caracteres pra conferência.
        "key_last4": integration.api_key[-4:] if len(integration.api_key) >= 4 else "",
        "updated_at": integration.updated_at,
    })


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def llm_test(request):
    """Testa a chave listando os modelos da conta (não gasta token)."""
    config = current_config()
    if not config:
        return Response({"ok": False, "detail": "Configure a chave primeiro."}, status=400)

    base = config["base_url"].rstrip("/")
    if base.endswith("/chat/completions"):
        models_url = base[: -len("/chat/completions")] + "/models"
    else:
        models_url = base + "/models"

    try:
        response = requests.get(models_url, headers=build_headers(config), timeout=30)
    except requests.RequestException as exc:
        return Response({"ok": False, "detail": f"Falha de conexão: {exc}"}, status=502)

    if response.status_code != 200:
        return Response({
            "ok": False,
            "detail": f"HTTP {response.status_code}: {response.text[:300]}",
        })

    try:
        data = response.json()
    except ValueError:
        return Response({"ok": False, "detail": "O provedor respondeu, mas não em JSON."})

    ids = [m.get("id") for m in data.get("data", []) if isinstance(m, dict) and m.get("id")]
    return Response({
        "ok": True,
        "detail": f"Chave ok: a conta lista {len(ids)} modelos. ✅",
        "models": ids,
    })
