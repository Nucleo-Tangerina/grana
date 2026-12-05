"""Modelos-base compartilhados."""
from django.db import models


class TimeStampedModel(models.Model):
    """Toda tabela do Grana ganha created_at/updated_at de graça."""

    created_at = models.DateTimeField("criado em", auto_now_add=True)
    updated_at = models.DateTimeField("atualizado em", auto_now=True)

    class Meta:
        abstract = True
