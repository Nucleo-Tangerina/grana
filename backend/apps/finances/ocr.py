"""OCR de boleto via LLM de visão (Groq ou OpenCode Go) — chave fica no servidor.

O provedor se configura na aba Integração do app (tabela IntegrationSettings).
Se nada estiver cadastrado, cai pro GROQ_API_KEY do .env, se existir.
"""
import base64
import json

import requests
from django.conf import settings

from apps.finances.models import IntegrationSettings

PROVIDERS = {
    "groq": {
        "base_url": "https://api.groq.com/openai/v1/chat/completions",
        "model": "meta-llama/llama-4-scout-17b-16e-instruct",
    },
    "opencode-go": {
        "base_url": "https://opencode.ai/inference/go/openai/v1/chat/completions",
        "model": "hy4-flash",
    },
}

PROMPT = """Você é um extrator de dados de boletos bancários brasileiros.
Analise a imagem e responda SOMENTE com um objeto JSON válido, sem nenhum texto extra:
{
  "beneficiary": "nome de quem vai receber, ou null",
  "amount": "valor sem R$, ponto como separador decimal, ex: 1234.56, ou null",
  "due_date": "AAAA-MM-DD, ou null",
  "digitable_line": "linha digitável, apenas dígitos, ou null"
}
Se um campo não estiver legível, use null."""


def current_config() -> dict | None:
    """Configuração ativa do provedor (banco primeiro, .env como fallback)."""
    integration = IntegrationSettings.get_solo()
    if integration.api_key:
        defaults = PROVIDERS.get(integration.provider, PROVIDERS["groq"])
        return {
            "provider": integration.provider,
            "api_key": integration.api_key,
            "base_url": integration.base_url or defaults["base_url"],
            "model": integration.model or defaults["model"],
            "session_id": str(integration.session_id),
        }
    if settings.GROQ_API_KEY:
        return {
            "provider": "groq",
            "api_key": settings.GROQ_API_KEY,
            "base_url": PROVIDERS["groq"]["base_url"],
            "model": settings.GROQ_MODEL,
            "session_id": "",
        }
    return None


def build_headers(config: dict) -> dict:
    """Headers da chamada: Authorization + sessão da Go quando couber."""
    headers = {"Authorization": f"Bearer {config['api_key']}"}
    if config.get("provider") == "opencode-go" and config.get("session_id"):
        headers["X-Opencode-Session"] = config["session_id"]
    return headers


def extract_boleto_data(image_bytes: bytes, mime_type: str) -> dict:
    config = current_config()
    if not config:
        raise RuntimeError("Nenhum provedor de OCR configurado. Cadastre a chave na aba Integração.")

    image_b64 = base64.b64encode(image_bytes).decode("ascii")
    payload = {
        "model": config["model"],
        "response_format": {"type": "json_object"},
        "messages": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:{mime_type};base64,{image_b64}"},
                    },
                    {"type": "text", "text": PROMPT},
                ],
            }
        ],
    }
    response = requests.post(
        config["base_url"],
        json=payload,
        headers=build_headers(config),
        timeout=60,
    )
    response.raise_for_status()
    content = response.json()["choices"][0]["message"]["content"]
    try:
        data = json.loads(content)
    except json.JSONDecodeError as exc:
        raise ValueError("o modelo não devolveu JSON válido") from exc
    return {
        "beneficiary": data.get("beneficiary"),
        "amount": data.get("amount"),
        "due_date": data.get("due_date"),
        "digitable_line": data.get("digitable_line"),
    }
