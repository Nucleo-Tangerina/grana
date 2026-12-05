#!/usr/bin/env python
"""Utilitário de linha de comando do Django para o Grana."""
import os
import sys


def main():
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    try:
        from django.core.management import execute_from_command_line
    except ImportError as exc:
        raise ImportError(
            "Não consegui importar o Django. Ele está instalado e "
            "disponível no seu PYTHONPATH? Você esqueceu de ativar o venv?"
        ) from exc
    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
