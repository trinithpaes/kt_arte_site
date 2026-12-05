from datetime import datetime
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.config import settings
from app.models.quote import Quote
from app.models.sale import Sale
from app.models.store_settings import StoreSettings

LOGO_PATH = Path(__file__).resolve().parents[1] / "assets" / "logo-kt-artes.png"

QUOTE_STATUS_LABELS = {
    "draft": "Rascunho",
    "sent": "Enviado",
    "approved": "Aprovado",
    "rejected": "Recusado",
    "converted": "Convertido em Venda",
}

SALE_STATUS_LABELS = {
    "paid": "Quitado",
    "partial": "Sinal / Parcial",
    "pending": "Pagamento Pendente",
    "cancelled": "Cancelado",
}

PAYMENT_LABELS = {
    "pix": "PIX",
    "cash": "Dinheiro",
    "credit_card": "Cartão de Crédito",
    "debit_card": "Cartão de Débito",
    "transfer": "Transferência",
    "other": "Outro",
}

CHANNEL_LABELS = {
    "in_person": "Presencial",
    "whatsapp": "WhatsApp",
    "quote": "Orçamento",
}


def _safe(text: str | None) -> str:
    return escape(text or "")


def _safe_multiline(text: str | None) -> str:
    return escape(text or "").replace("\n", "<br/>")


def _fmt_local_date(dt: datetime) -> str:
    tz = ZoneInfo(settings.APP_TIMEZONE)
    return dt.astimezone(tz).strftime("%d/%m/%Y")


def _fmt_local_datetime(dt: datetime) -> str:
    tz = ZoneInfo(settings.APP_TIMEZONE)
    return dt.astimezone(tz).strftime("%d/%m/%Y %H:%M")


def _fmt_brl(value: Decimal) -> str:
    formatted = f"{value:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {formatted}"


def _fmt_qty(value: Decimal) -> str:
    normalized = value.normalize()
    text = format(normalized, "f")
    return text.replace(".", ",")


def _build_document_pdf(
    *,
    doc_label: str,
    doc_number: int,
    issued_str: str,
    status_str: str,
    customer_name: str,
    info_left_extra: str,
    info_right_html: str,
    items: list,
    discount: Decimal,
    total_amount: Decimal,
    total_label: str,
    extra_totals: list[tuple[str, str]] | None = None,
    notes: str | None,
    footer_note: str,
    store: StoreSettings | None,
) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=15 * mm,
        bottomMargin=18 * mm,
    )

    styles = getSampleStyleSheet()
    brand_navy = colors.HexColor("#0A143B")
    brand_magenta = colors.HexColor("#EC2D94")
    brand_cyan = colors.HexColor("#0095FF")
    brand_bg = colors.HexColor("#F4F7FC")
    text_dark = colors.HexColor("#0B1437")
    text_muted = colors.HexColor("#64748B")

    title_style = ParagraphStyle(
        "KTTitle",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=colors.white,
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        "KTSubtitle",
        parent=styles["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#CBD5E1"),
    )
    heading_style = ParagraphStyle(
        "KTHeading",
        parent=styles["Heading3"],
        fontSize=11,
        textColor=brand_navy,
        spaceBefore=8,
        spaceAfter=4,
    )
    normal_style = ParagraphStyle(
        "KTNormal",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13,
        textColor=text_dark,
    )
    muted_style = ParagraphStyle(
        "KTMuted",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=text_muted,
    )

    store_name = _safe(store.store_name if store else "KT.artes")
    tagline = _safe(
        store.tagline
        if store
        else "Personalizados, serviços gráficos e produção sob encomenda"
    )

    if LOGO_PATH.exists():
        brand_cell: object = Image(
            str(LOGO_PATH), width=46 * mm, height=23 * mm, kind="proportional"
        )
    else:
        brand_cell = Paragraph(f"<b>{store_name}</b>", title_style)

    header_table = Table(
        [
            [
                brand_cell,
                Paragraph(
                    f"<b>{_safe(doc_label)} #{doc_number:04d}</b><br/>"
                    f"Emitido em: {_safe(issued_str)}<br/>"
                    f"Status: {_safe(status_str)}",
                    ParagraphStyle(
                        "HeaderRight",
                        parent=subtitle_style,
                        alignment=2,
                        leading=13.5,
                        textColor=colors.white,
                    ),
                ),
            ],
            [Paragraph(tagline, subtitle_style), ""],
        ],
        colWidths=[112 * mm, 62 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), brand_navy),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 14),
                ("RIGHTPADDING", (0, 0), (-1, -1), 14),
                ("TOPPADDING", (0, 0), (-1, 0), 11),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 11),
                ("SPAN", (1, 0), (1, 1)),
                ("LINEBELOW", (0, -1), (0, -1), 2.5, brand_magenta),
                ("LINEBELOW", (1, -1), (1, -1), 2.5, brand_cyan),
            ]
        )
    )

    elements: list = [header_table, Spacer(1, 7 * mm)]

    info_table = Table(
        [
            [
                Paragraph(
                    f"<b>Cliente:</b> {_safe(customer_name)}<br/>{info_left_extra}",
                    normal_style,
                ),
                Paragraph(info_right_html, normal_style),
            ]
        ],
        colWidths=[95 * mm, 79 * mm],
    )
    info_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), brand_bg),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#CBD5E1")),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(info_table)
    elements.append(Spacer(1, 6 * mm))

    elements.append(Paragraph("Itens", heading_style))

    table_data = [["#", "Descrição do Produto / Serviço", "Qtd", "Valor Unit.", "Subtotal"]]
    subtotal_items = Decimal("0")
    for idx, item in enumerate(items, start=1):
        subtotal_items += item.subtotal
        table_data.append(
            [
                str(idx),
                Paragraph(_safe(item.description), normal_style),
                _fmt_qty(item.quantity),
                _fmt_brl(item.unit_price),
                _fmt_brl(item.subtotal),
            ]
        )

    items_table = Table(
        table_data,
        colWidths=[10 * mm, 92 * mm, 18 * mm, 27 * mm, 27 * mm],
        repeatRows=1,
    )
    items_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), brand_navy),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("ALIGN", (0, 0), (0, -1), "CENTER"),
                ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(items_table)
    elements.append(Spacer(1, 5 * mm))

    totals_rows = [["Subtotal dos itens:", _fmt_brl(subtotal_items)]]
    if discount > 0:
        totals_rows.append(["Desconto:", f"- {_fmt_brl(discount)}"])
    totals_rows.append([total_label, _fmt_brl(total_amount)])
    total_row_index = len(totals_rows) - 1
    if extra_totals:
        for label, val in extra_totals:
            totals_rows.append([label, val])

    totals_table = Table(totals_rows, colWidths=[132 * mm, 42 * mm])
    totals_table.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
                ("FONTSIZE", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
                ("FONTNAME", (0, total_row_index), (-1, total_row_index), "Helvetica-Bold"),
                ("FONTSIZE", (0, total_row_index), (-1, total_row_index), 11.5),
                ("TEXTCOLOR", (0, total_row_index), (-1, total_row_index), brand_navy),
                ("LINEABOVE", (0, total_row_index), (-1, total_row_index), 1.5, brand_cyan),
                ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
            ]
        )
    )
    elements.append(totals_table)

    if notes:
        elements.append(Spacer(1, 6 * mm))
        elements.append(Paragraph("Observações e Condições", heading_style))
        elements.append(Paragraph(_safe_multiline(notes), normal_style))

    elements.append(Spacer(1, 10 * mm))
    contact_parts = []
    if store:
        if store.whatsapp_number:
            contact_parts.append(f"WhatsApp: {_safe(store.whatsapp_number)}")
        if store.instagram_handle:
            contact_parts.append(f"Instagram: {_safe(store.instagram_handle)}")
        if store.email:
            contact_parts.append(f"E-mail: {_safe(store.email)}")
        if store.address:
            contact_parts.append(f"Endereço: {_safe(store.address)}")
    footer_line = (
        " | ".join(contact_parts)
        or f"{store_name} — Personalizados e Serviços Gráficos"
    )
    elements.append(
        Paragraph(
            f"<b>{store_name}</b> — {footer_line}<br/>{_safe(footer_note)}",
            muted_style,
        )
    )

    doc.build(elements)
    return buffer.getvalue()


def generate_quote_pdf(quote: Quote, store: StoreSettings | None) -> bytes:
    validity_str = quote.valid_until.strftime("%d/%m/%Y") if quote.valid_until else "7 dias"
    whatsapp = _safe(
        store.whatsapp_number if store and store.whatsapp_number else "WhatsApp KT.artes"
    )
    return _build_document_pdf(
        doc_label="ORÇAMENTO",
        doc_number=quote.quote_number,
        issued_str=_fmt_local_date(quote.created_at),
        status_str=QUOTE_STATUS_LABELS.get(quote.status, quote.status),
        customer_name=quote.customer_name,
        info_left_extra=f"<b>Telefone/WhatsApp:</b> {_safe(quote.customer_phone or 'Não informado')}",
        info_right_html=f"<b>Validade:</b> {_safe(validity_str)}<br/><b>Atendimento:</b> {whatsapp}",
        items=quote.items,
        discount=quote.discount,
        total_amount=quote.total_amount,
        total_label="TOTAL DO ORÇAMENTO:",
        notes=quote.notes,
        footer_note="A produção inicia mediante aprovação do orçamento e confirmação da arte.",
        store=store,
    )


def generate_sale_receipt_pdf(sale: Sale, store: StoreSettings | None) -> bytes:
    payment_str = PAYMENT_LABELS.get(sale.payment_method, sale.payment_method)
    channel_str = CHANNEL_LABELS.get(sale.channel, sale.channel)
    extra_totals: list[tuple[str, str]] = [
        ("Valor pago:", _fmt_brl(sale.amount_paid)),
    ]
    if sale.balance_due > 0:
        extra_totals.append(("SALDO RESTANTE A PAGAR:", _fmt_brl(sale.balance_due)))

    payments_lines = []
    if sale.payments:
        payments_lines.append("Histórico de pagamentos recebidos:")
        for p in sale.payments:
            pm = PAYMENT_LABELS.get(p.payment_method, p.payment_method)
            note_txt = f" ({p.notes})" if p.notes else ""
            payments_lines.append(
                f"• {_fmt_local_datetime(p.created_at)} — {_fmt_brl(p.amount)} via {pm}{note_txt}"
            )
    combined_notes_parts = []
    if payments_lines:
        combined_notes_parts.append("\n".join(payments_lines))
    if sale.notes:
        combined_notes_parts.append(sale.notes)
    combined_notes = "\n\n".join(combined_notes_parts) or None

    return _build_document_pdf(
        doc_label="RECIBO DE PEDIDO",
        doc_number=sale.sale_number,
        issued_str=_fmt_local_datetime(sale.created_at),
        status_str=SALE_STATUS_LABELS.get(sale.status, sale.status),
        customer_name=sale.customer_name,
        info_left_extra=f"<b>Canal de atendimento:</b> {_safe(channel_str)}",
        info_right_html=f"<b>Última forma de pgto:</b> {_safe(payment_str)}<br/><b>Situação:</b> {_safe(SALE_STATUS_LABELS.get(sale.status, sale.status))}",
        items=sale.items,
        discount=sale.discount,
        total_amount=sale.total_amount,
        total_label="TOTAL DO PEDIDO:",
        extra_totals=extra_totals,
        notes=combined_notes,
        footer_note="Obrigado pela preferência! Guarde este comprovante para acompanhamento do seu pedido.",
        store=store,
    )
