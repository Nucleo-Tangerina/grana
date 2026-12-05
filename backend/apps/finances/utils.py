"""Helpers de mês — tudo aqui trabalha com o dia 1 do mês."""
import calendar
from datetime import date


def first_of_month(day: date) -> date:
    return date(day.year, day.month, 1)


def current_month() -> date:
    return first_of_month(date.today())


def parse_month(value: str | None) -> date | None:
    """Aceita 'YYYY-MM' (ou 'YYYY-MM-DD') e devolve o dia 1 do mês.

    Retorna None se vazio ou inválido — chamadas nunca devem explodir por
    causa de um parâmetro de query torto.
    """
    if not value:
        return None
    try:
        year, month = value.split("-")[:2]
        return date(int(year), int(month), 1)
    except (ValueError, TypeError):
        return None


def month_length(month: date) -> int:
    """Quantos dias o mês tem (para achar o último dia útil de um due_day 31)."""
    return calendar.monthrange(month.year, month.month)[1]
