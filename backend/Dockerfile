# syntax=docker/dockerfile:1
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_SETTINGS_MODULE=config.settings

WORKDIR /app

# Dependências primeiro — aproveita o cache de build do Docker/CI
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Código da aplicação
COPY . .

# Estáticos do admin (servidos pelo WhiteNoise em produção)
RUN python manage.py collectstatic --noinput

# Roda sem privilégios
RUN addgroup --system django && adduser --system --ingroup django django \
    && chown -R django:django /app
USER django

EXPOSE 8000

# Aplica as migrations e sobra executando o CMD
ENTRYPOINT ["sh", "/app/entrypoint.sh"]
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "2", "--timeout", "60"]
