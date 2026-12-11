"""Exportação de relatórios mensais em CSV e PDF."""

from __future__ import annotations

import csv
import io
from decimal import Decimal
from xml.sax.saxutils import escape
from uuid import UUID

from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from app.models import User
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.transaction import TransactionFilters
from app.services.analytics_service import AnalyticsService
from app.utils.formatting import brl, pct
from app.utils.periods import Month

TYPE_LABEL = {"income": "Receita", "expense": "Despesa"}
_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _safe_cell(value: str) -> str:
    """Evita CSV/Formula injection ao abrir o arquivo em planilhas."""
    return f"'{value}" if value and value.startswith(_FORMULA_PREFIXES) else value


def _decimal_br(value: Decimal) -> str:
    return f"{value:.2f}".replace(".", ",")


class ExportService:
    def __init__(self, db: Session) -> None:
        self.repo = TransactionRepository(db)
        self.analytics = AnalyticsService(db)

    def _transactions(self, user_id: UUID, month: Month):
        return self.repo.list_all(user_id, TransactionFilters(start_date=month.start, end_date=month.end))

    # ------------------------------------------------------------------ CSV
    def monthly_csv(self, user_id: UUID, month: Month) -> bytes:
        report = self.analytics.monthly_report(user_id, month)
        buffer = io.StringIO()
        writer = csv.writer(buffer, delimiter=";", lineterminator="\n")

        writer.writerow([f"FinTrack — Relatório de {month.long_label}"])
        writer.writerow([])
        writer.writerow(["Resumo", "Valor (R$)"])
        writer.writerow(["Total de receitas", _decimal_br(report.total_income)])
        writer.writerow(["Total de despesas", _decimal_br(report.total_expense)])
        writer.writerow(["Saldo do mês", _decimal_br(report.balance)])
        if report.top_expense_category:
            writer.writerow(["Categoria com maior gasto", _safe_cell(report.top_expense_category.name)])
        writer.writerow([])

        writer.writerow(["Despesas por categoria", "Valor (R$)", "% do total", "Transações"])
        for c in report.expenses_by_category:
            writer.writerow([_safe_cell(c.name), _decimal_br(c.total), f"{c.percentage:.1f}".replace(".", ","), c.count])
        writer.writerow([])

        writer.writerow(["Data", "Tipo", "Categoria", "Descrição", "Valor (R$)", "Observações"])
        for t in self._transactions(user_id, month):
            writer.writerow(
                [
                    t.date.strftime("%d/%m/%Y"),
                    TYPE_LABEL[t.type],
                    _safe_cell(t.category.name),
                    _safe_cell(t.description),
                    _decimal_br(Decimal(t.amount)),
                    _safe_cell(t.notes or ""),
                ]
            )
        # BOM para o Excel reconhecer UTF-8 corretamente
        return ("﻿" + buffer.getvalue()).encode("utf-8")

    # ------------------------------------------------------------------ PDF
    def monthly_pdf(self, user: User, month: Month) -> bytes:
        report = self.analytics.monthly_report(user.id, month)
        transactions = self._transactions(user.id, month)

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm,
            title=f"FinTrack - Relatório {month.key}", author="FinTrack",
        )
        styles = getSampleStyleSheet()
        h1 = ParagraphStyle("h1", parent=styles["Title"], fontSize=20, alignment=0, spaceAfter=2)
        h2 = ParagraphStyle("h2", parent=styles["Heading2"], fontSize=12, spaceBefore=12, spaceAfter=6)
        muted = ParagraphStyle("muted", parent=styles["Normal"], textColor=colors.HexColor("#6b7280"), fontSize=9)
        cell = ParagraphStyle("cell", parent=styles["Normal"], fontSize=8, leading=10)
        cell_right = ParagraphStyle("cellr", parent=cell, alignment=TA_RIGHT)

        green, red = colors.HexColor("#16a34a"), colors.HexColor("#dc2626")
        story = [
            Paragraph("FinTrack", h1),
            Paragraph(f"Relatório mensal — {month.long_label.capitalize()} · {escape(user.name)}", muted),
            Spacer(1, 8),
        ]

        summary = [
            ["Receitas", "Despesas", "Saldo do mês", "Taxa de poupança"],
            [
                brl(report.total_income),
                brl(report.total_expense),
                brl(report.balance),
                pct(report.savings_rate) if report.savings_rate is not None else "—",
            ],
        ]
        summary_table = Table(summary, colWidths=[43 * mm] * 4)
        summary_table.setStyle(
            TableStyle(
                [
                    ("FONTSIZE", (0, 0), (-1, 0), 8),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#6b7280")),
                    ("FONTSIZE", (0, 1), (-1, 1), 13),
                    ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
                    ("TEXTCOLOR", (0, 1), (0, 1), green),
                    ("TEXTCOLOR", (1, 1), (1, 1), red),
                    ("TEXTCOLOR", (2, 1), (2, 1), green if report.balance >= 0 else red),
                    ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(summary_table)

        cmp = report.comparison
        lines = []
        for key, label in (("income", "Receitas"), ("expense", "Despesas"), ("balance", "Saldo")):
            c = cmp[key]
            change = f"{c.change_pct:+.1f}%".replace(".", ",") if c.change_pct is not None else "sem base"
            lines.append(f"{label}: {brl(c.current)} vs {brl(c.previous)} no mês anterior ({change})")
        story += [Paragraph("Comparação com o mês anterior", h2)] + [Paragraph(line, cell) for line in lines]

        if report.top_expense_category:
            t = report.top_expense_category
            story.append(Spacer(1, 4))
            story.append(
                Paragraph(f"<b>Categoria com maior gasto:</b> {escape(t.name)} — {brl(t.total)} ({pct(t.percentage)})", cell)
            )

        def styled_table(rows, widths, right_cols):
            table = Table(rows, colWidths=widths, repeatRows=1)
            style = [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#f3f4f6")),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("LINEBELOW", (0, 0), (-1, -1), 0.25, colors.HexColor("#e5e7eb")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
            for col in right_cols:
                style.append(("ALIGN", (col, 0), (col, -1), "RIGHT"))
            table.setStyle(TableStyle(style))
            return table

        if report.expenses_by_category:
            story.append(Paragraph("Despesas por categoria", h2))
            rows = [["Categoria", "Transações", "% do total", "Valor"]]
            rows += [[c.name, str(c.count), pct(c.percentage), brl(c.total)] for c in report.expenses_by_category]
            story.append(styled_table(rows, [80 * mm, 28 * mm, 28 * mm, 38 * mm], [1, 2, 3]))

        story.append(Paragraph("Transações do mês", h2))
        if transactions:
            rows = [["Data", "Descrição", "Categoria", "Tipo", "Valor"]]
            for t in transactions:
                sign = "+" if t.type == "income" else "-"
                rows.append(
                    [
                        t.date.strftime("%d/%m/%Y"),
                        Paragraph(escape(t.description), cell),
                        Paragraph(escape(t.category.name), cell),
                        TYPE_LABEL[t.type],
                        Paragraph(f"{sign} {brl(Decimal(t.amount))}", cell_right),
                    ]
                )
            story.append(styled_table(rows, [20 * mm, 68 * mm, 36 * mm, 18 * mm, 32 * mm], [4]))
        else:
            story.append(Paragraph("Nenhuma transação registrada neste mês.", muted))

        doc.build(story)
        return buffer.getvalue()
