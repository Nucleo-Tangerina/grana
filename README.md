# 🪙 Grana

App pessoal de custos mensais, pensado pra substituir a planilha de controle financeiro
no dia a dia do iPhone. Cada conta sabe **qual fonte de renda a paga** — então você sempre
sabe quanto sobrou do Salário, do Freelance, do 13º...

**Backend**: Django + DRF (JWT) + Postgres, tudo em Docker.
**Mobile**: Expo (React Native) rodando no Expo Go — sem App Store, sem conta Apple Developer.
**Deploy**: GitHub Actions → imagem no GHCR → EasyPanel.

Licença **MIT** — pode usar, copiar e adaptar à vontade.

---

## ✨ O que ele faz

- **Contas a pagar**: título, valor, vencimento, status (pago/pendente), tipo (pix, boleto, dinheiro), código Pix, linha digitável e pessoa.
- **Fontes de renda**: cada conta é paga por uma fonte (Salário, Freelance, 13º...).
- **Recebimentos por mês**: previsto × recebido, por fonte.
- **Resumo do mês**: quanto cada fonte já comprometeu, já pagou e quanto sobrou — direto do banco.
- **Contas fixas (recorrentes)**: regras que geram as contas do mês automaticamente (idempotente — rodar 2× não duplica).
- **Logos das marcas e das fontes**: contas reconhecem a marca pelo título (TIM, Energisa, Magalu...), e cada fonte aceita **upload de logo próprio**.
- **Dedução instantânea**: ao marcar pago, o valor deduz do saldo da fonte e do mês na hora (atualização otimista).
- **Seletor de data nativo** do iPhone no vencimento.
- **Perfil com foto e troca de senha**.
- **Banco via Open Finance (opcional)**: saldo e últimas transações pelo conector gratuito MeuPluggy, só leitura.
- **OCR de boleto (opcional)**: foto do boleto → Gemini extrai valor/vencimento/linha digitável pra você só confirmar.
- **Admin web do Django** de brinde: gerencie tudo pelo PC.

## 🧱 Arquitetura

```
iPhone (Expo Go) ──HTTPS──► Django REST API (gunicorn + whitenoise)
                                 │
                          Postgres (EasyPanel)
                                 │
        GitHub Actions: testes → build imagem → GHCR → webhook redeploy
```

```
grana/
├─ backend/            # Django + DRF
│  ├─ Dockerfile       # imagem única de produção (migra e sobe gunicorn)
│  ├─ config/          # settings, urls
│  ├─ apps/
│  │  ├─ core/         # modelo-base + /api/health/
│  │  └─ finances/     # modelos, serializers, views, seed, OCR, testes
│  ├─ seed_demo.json   # dados fictícios (commitado)
│  └─ dados_pessoais.json  # SEUS dados reais (gitignored — nunca commitar)
├─ mobile/             # app Expo (React Native)
├─ docker-compose.yml  # dev: Postgres + Django com hot reload
├─ .github/workflows/deploy.yml
└─ LICENSE (MIT)
```

## 🚀 Rodando em desenvolvimento

Pré-requisito: Docker instalado.

```sh
cp .env.example .env   # ajuste se quiser
docker compose up -d --wait
docker compose run --rm web python manage.py seed   # dados fictícios de exemplo
```

- API: http://localhost:8000/api
- Admin: http://localhost:8000/admin (usuário `martins`, senha do `DJANGO_SUPERUSER_PASSWORD` no `.env` — padrão dev: `grana123`)

Para popular com **seus dados reais**, edite `backend/dados_pessoais.json`
(este arquivo está no `.gitignore` de propósito) e rode:

```sh
docker compose run --rm web python manage.py seed --arquivo dados_pessoais.json --force
```

## 📡 API

| Endpoint | O quê |
|---|---|
| `POST /api/auth/token/` | Login (username + password) → `{access, refresh}` |
| `POST /api/auth/token/refresh/` | Renovar token |
| `GET/POST /api/sources/` | Fontes de renda |
| `GET/POST /api/incomes/?month=YYYY-MM` | Recebimentos do mês |
| `GET/POST /api/bills/?month=&status=&source=` | Contas |
| `POST /api/bills/{id}/pay/` | Alterna pago ↔ pendente |
| `GET/POST /api/recurring-rules/` | Contas fixas |
| `POST /api/recurring-rules/generate/` | Gera as contas do mês `{ "month": "2026-12" }` |
| `GET /api/month-summary/?month=` | Resumo por fonte (a pagar, pago, sobrou) |
| `POST /api/ocr/boleto/` | Foto do boleto → dados extraídos (requer `GEMINI_API_KEY`) |
| `GET /api/health/` | Healthcheck |
| `GET/PATCH /api/profile/` | Perfil (nome, email, avatar) |
| `POST /api/profile/change-password/` | Trocar senha |
| `GET /api/bank/status/` | Status da conexão Pluggy |
| `GET /api/bank/accounts/` | Contas e saldos via Open Finance |
| `GET /api/bank/transactions/` | Últimas transações (só leitura) |

## 🚢 Deploy (GHCR + EasyPanel)

1. **GitHub**: crie o repo (ex.: `Nucleo-Tangerina/grana`) e dê push na `main`.
   O workflow roda os testes e publica `ghcr.io/<owner>/grana:latest` automaticamente.
2. **EasyPanel → App Postgres**: crie e anote HOST, DB, USER, PASSWORD, PORT.
3. **EasyPanel → App Docker**: imagem `ghcr.io/<owner>/grana:latest`, porta **8000**, healthcheck `GET /api/health/`.
   (A imagem não contém nenhum segredo — pode ser pública.)
4. **Variáveis de ambiente** do app:

   | Var | Exemplo produção |
   |---|---|
   | `DEBUG` | `0` |
   | `SECRET_KEY` | string longa e aleatória |
   | `ALLOWED_HOSTS` | `api.seudominio.com` |
   | `POSTGRES_HOST/PORT/DB/USER/PASSWORD` | credenciais do app Postgres |
   | `DJANGO_SUPERUSER_USERNAME/EMAIL/PASSWORD` | usados pelo `seed` |
   | `GROQ_API_KEY` | opcional (OCR via Groq) |
   | `PLUGGY_CLIENT_ID/SECRET/ITEM_ID` | opcional (Open Finance) |
   | `CORS_ALLOWED_ORIGINS` | opcional, só para uso via navegador |

5. **Domínio**: aponte um subdomínio pro EasyPanel e ative o SSL grátis (Let's Encrypt).
6. **Redeploy automático**: no EasyPanel, copie o webhook de deploy do app e crie o secret
   `EASYPANEL_WEBHOOK_URL` no GitHub (Settings → Secrets → Actions). Pronto: push na `main`
   → imagem nova → EasyPanel puxa sozinho.
7. **Primeiro seed em produção** (uma vez só): console do app no EasyPanel ou SSH —
   `python manage.py seed --arquivo dados_pessoais.json`.

## 📱 Mobile (Expo Go no iPhone)

1. Em `mobile/.env`: `EXPO_PUBLIC_API_URL=http://SEU_IP_LOCAL:8000/api`
   (no iPhone, `localhost` não alcança seu PC — use o IP da sua máquina na rede;
   em produção, `https://api.seudominio.com/api`)
2. `cd mobile && npx expo start` e escaneie o QR no Expo Go.
   No Windows, libere a porta 8000 no firewall (rede privada) para o iPhone alcançar.

## 🔐 OCR de boletos (opcional)

Crie uma chave gratuita em [console.groq.com](https://console.groq.com) e defina
`GROQ_API_KEY` no ambiente (modelo de visão default: `llama-4-scout-17b-16e-instruct`,
configurável via `GROQ_MODEL`). Sem chave, o app funciona normalmente — só o botão de
fotografar boleto fica desativado. A chave fica **só no servidor**.

## 🏦 Banco via Open Finance (opcional, grátis)

O Grana lê saldo e transações das suas contas usando o **conector MeuPluggy** da Pluggy
(gratuito, só leitura, até 5 conexões — ideal pra uso pessoal):

1. Conecte seus bancos no app **Meu Pluggy** ([meu.pluggy.ai](https://meu.pluggy.ai)).
2. No [Dashboard da Pluggy](https://dashboard.pluggy.ai), adicione o conector **MeuPluggy**
   (Demo → Connect Account → MeuPluggy).
3. Copie o **itemId** e o **Client ID / Client Secret** e coloque no `.env`:
   `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET`, `PLUGGY_ITEM_ID`.
4. Reinicie o backend e abra a aba **Banco** no app.

A autorização dura 1 ano (renove repetindo o passo 2). Credenciais ficam só no servidor.
Guia oficial: [Personal use: read your own data with Meu Pluggy](https://docs.pluggy.ai/en/docs/guides/meu-pluggy-personal-use.md).

## 🧪 Testes

```sh
docker compose run --rm -e POSTGRES_DB= web python manage.py test
```

## 🤝 Contribuindo

Issues e PRs são bem-vindos. A ideia é manter tudo simples, mobile-first e sem frescura.

MIT © Nucleo Tangerina
