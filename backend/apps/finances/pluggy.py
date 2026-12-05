"""Cliente mínimo da Pluggy — conector MeuPluggy (uso pessoal, gratuito).

Fluxo (uma vez só, no site da Pluggy):
1. Conecte seus bancos no app Meu Pluggy (meu.pluggy.ai)
2. No Dashboard, adicione o conector MeuPluggy (Demo → Connect Account)
3. Copie itemId + Client ID + Client Secret para o .env

Docs: https://docs.pluggy.ai/en/docs/guides/meu-pluggy-personal-use.md
"""
import time

import requests
from django.conf import settings

BASE_URL = "https://api.pluggy.ai"

# A API Key dura 2h — guardamos em memória com 5 min de margem pra não
# ficar batendo no /auth a cada request (que tem rate limit próprio).
_api_key_cache = {"key": None, "expires_at": 0.0}


def configured() -> bool:
    return bool(
        settings.PLUGGY_CLIENT_ID and settings.PLUGGY_CLIENT_SECRET and settings.PLUGGY_ITEM_ID
    )


def get_api_key() -> str:
    now = time.time()
    if _api_key_cache["key"] and now < _api_key_cache["expires_at"]:
        return _api_key_cache["key"]
    response = requests.post(
        f"{BASE_URL}/auth",
        json={
            "clientId": settings.PLUGGY_CLIENT_ID,
            "clientSecret": settings.PLUGGY_CLIENT_SECRET,
        },
        timeout=20,
    )
    response.raise_for_status()
    api_key = response.json()["apiKey"]
    _api_key_cache.update(key=api_key, expires_at=now + 2 * 3600 - 300)
    return api_key


def _get(path: str, **params):
    response = requests.get(
        f"{BASE_URL}{path}",
        params=params,
        headers={"X-API-KEY": get_api_key()},
        timeout=25,
    )
    response.raise_for_status()
    return response.json()


def get_item() -> dict:
    """Status da conexão MeuPluggy (inclui consentExpiresAt e erros)."""
    return _get(f"/items/{settings.PLUGGY_ITEM_ID}")


def list_accounts() -> list[dict]:
    data = _get("/accounts", itemId=settings.PLUGGY_ITEM_ID)
    return data.get("results", [])


def list_transactions(account_id: str | None = None, page_size: int = 30) -> list[dict]:
    params: dict = {"pageSize": page_size}
    if account_id:
        params["accountId"] = account_id
    else:
        params["itemId"] = settings.PLUGGY_ITEM_ID
    data = _get("/transactions", **params)
    return data.get("results", [])
