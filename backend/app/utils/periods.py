"""Utilitários de período (mês de referência)."""

import calendar
import datetime as dt
from dataclasses import dataclass

MONTH_ABBR_PT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]
WEEKDAYS_PT = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"]
# Forma usada em frases: "às segundas-feiras", "aos sábados"
WEEKDAYS_ON_PT = [
    "às segundas-feiras", "às terças-feiras", "às quartas-feiras", "às quintas-feiras",
    "às sextas-feiras", "aos sábados", "aos domingos",
]


@dataclass(frozen=True)
class Month:
    year: int
    month: int

    @classmethod
    def parse(cls, value: str | None) -> "Month":
        """Aceita 'YYYY-MM'. Sem valor, usa o mês corrente."""
        if not value:
            today = dt.date.today()
            return cls(today.year, today.month)
        try:
            year_str, month_str = value.split("-")
            year, month = int(year_str), int(month_str)
        except ValueError as exc:
            raise ValueError("Mês inválido. Use o formato YYYY-MM.") from exc
        if not (1 <= month <= 12) or not (1900 <= year <= 2999):
            raise ValueError("Mês inválido. Use o formato YYYY-MM.")
        return cls(year, month)

    @property
    def start(self) -> dt.date:
        return dt.date(self.year, self.month, 1)

    @property
    def end(self) -> dt.date:
        return dt.date(self.year, self.month, calendar.monthrange(self.year, self.month)[1])

    @property
    def days(self) -> int:
        return calendar.monthrange(self.year, self.month)[1]

    def shift(self, months: int) -> "Month":
        index = self.year * 12 + (self.month - 1) + months
        return Month(index // 12, index % 12 + 1)

    @property
    def key(self) -> str:
        return f"{self.year:04d}-{self.month:02d}"

    @property
    def label(self) -> str:
        return f"{MONTH_ABBR_PT[self.month - 1]}/{str(self.year)[2:]}"

    @property
    def long_label(self) -> str:
        names = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
                 "agosto", "setembro", "outubro", "novembro", "dezembro"]
        return f"{names[self.month - 1]} de {self.year}"


def pct_change(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return round((current - previous) / abs(previous) * 100, 1)
