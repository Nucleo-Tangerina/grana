"""OCR de boleto via Groq (Llama 4 Scout, visão) — a chave fica no servidor.

Crie uma chave gratuita em https://console.groq.com e defina GROQ_API_KEY no
ambiente. Modelo de visão default: llama-4-scout-17b-16e-instruct.
"""
import base64
import json

import requests
from django.conf import settings

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"

PROMPT = """Você é um extrator de dados de boletos bancários brasileiros.
Analise a imagem e responda SOMENTE com um objeto JSON válido, sem nenhum texto extra:
{
  "beneficiary": "nome de quem vai receber, ou null",
  "amount": "valor sem R$, ponto como separador decimal, ex: 1234.56, ou null",
  "due_date": "AAAA-MM-DD, ou null",
  "digitable_line": "linha digitável, apenas dígitos, ou null"
}
Se um campo não estiver legível, use null."""


def extract_boleto_data(image_bytes: bytes, mime_type: str) -> dict:
    if not settings.GROQ_API_KEY:
        raise RuntimeError("GROQ_API_KEY não configurada no ambiente.")

    image_b64 = base64.b64encode(image_bytes).decode("ascii")
    payload = {
        "model": settings.GROQ_MODEL,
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
        GROQ_URL,
        json=payload,
        headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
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
