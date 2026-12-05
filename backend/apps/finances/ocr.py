"""OCR de boleto via Gemini (google-genai) — a chave fica no servidor, nunca no app."""
import json

from google import genai
from google.genai import types

PROMPT = """Você é um extrator de dados de boletos bancários brasileiros.
Analise a imagem e responda SOMENTE com um objeto JSON válido, sem nenhum texto extra:
{
  "beneficiary": "nome de quem vai receber, ou null",
  "amount": "valor sem R$, ponto como separador decimal, ex: 1234.56, ou null",
  "due_date": "AAAA-MM-DD, ou null",
  "digitable_line": "linha digitável, apenas dígitos, ou null"
}
Se um campo não estiver legível, use null."""


def extract_boleto_data(image_bytes: bytes, mime_type: str, api_key: str, model: str) -> dict:
    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model=model,
        contents=[
            PROMPT,
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
        ],
    )
    text = (response.text or "").strip()
    if text.startswith("```"):
        text = text.strip("`")
        if text.lower().startswith("json"):
            text = text[4:]
        text = text.strip()
    try:
        data = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("o modelo não devolveu JSON válido") from exc
    return {
        "beneficiary": data.get("beneficiary"),
        "amount": data.get("amount"),
        "due_date": data.get("due_date"),
        "digitable_line": data.get("digitable_line"),
    }
