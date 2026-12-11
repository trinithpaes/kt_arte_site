import re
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
from reportlab.platypus import (
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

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


def _fmt_phone(raw: str | None) -> str:
    if not raw:
        return ""
    digits = re.sub(r"\D", "", raw)
    if digits.startswith("55") and len(digits) in (12, 13):
        digits = digits[2:]
    if len(digits) == 11:
        return f"({digits[:2]}) {digits[2:7]}-{digits[7:]}"
    if len(digits) == 10:
        return f"({digits[:2]}) {digits[2:6]}-{digits[6:]}"
    return raw.strip()


def _build_document_pdf(
    *,
    doc_label: str,
    doc_number: int,
    issued_str: str,
    status_str: str,
    header_extra_line: str | None = None,
    customer_name: str,
    customer_details_lines: list[str],
    items: list,
    items_section_title: str,
    discount: Decimal,
    total_amount: Decimal,
    total_label: str,
    extra_totals: list[tuple[str, str]] | None = None,
    conditions_title: str,
    conditions_lines: list[str],
    notes: str | None,
    closing_callout: str,
    store: StoreSettings | None,
) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=14 * mm,
        bottomMargin=22 * mm,
        title=f"{doc_label} #{doc_number:04d} - KT.artes",
        author="KT.artes",
    )

    styles = getSampleStyleSheet()
    brand_navy = colors.HexColor("#0A143B")
    brand_navy_soft = colors.HexColor("#162356")
    brand_magenta = colors.HexColor("#EC2D94")
    brand_cyan = colors.HexColor("#0095FF")
    brand_cyan_light = colors.HexColor("#4BE1FF")
    brand_bg = colors.HexColor("#F6F8FC")
    border_light = colors.HexColor("#CBD5E1")
    border_subtle = colors.HexColor("#E2E8F0")
    text_dark = colors.HexColor("#0B1437")
    text_muted = colors.HexColor("#64748B")
    emerald_dark = colors.HexColor("#047857")

    title_style = ParagraphStyle(
        "KTTitle",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=20,
        textColor=colors.white,
        spaceAfter=2,
    )
    subtitle_style = ParagraphStyle(
        "KTSubtitle",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#CBD5E1"),
    )
    header_right_style = ParagraphStyle(
        "KTHeaderRight",
        parent=styles["Normal"],
        alignment=2,
        fontSize=8.8,
        leading=13,
        textColor=colors.HexColor("#E2E8F0"),
    )
    card_kicker_blue = ParagraphStyle(
        "KTKickerBlue",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=10,
        textColor=brand_cyan,
        spaceAfter=3,
    )
    card_kicker_pink = ParagraphStyle(
        "KTKickerPink",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=10,
        textColor=brand_magenta,
        spaceAfter=3,
    )
    card_title_style = ParagraphStyle(
        "KTCardTitle",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=10.5,
        leading=14,
        textColor=brand_navy,
        spaceAfter=2,
    )
    normal_style = ParagraphStyle(
        "KTNormal",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=text_dark,
    )
    small_style = ParagraphStyle(
        "KTSmall",
        parent=styles["Normal"],
        fontSize=8.3,
        leading=12,
        textColor=colors.HexColor("#334155"),
    )
    section_heading_style = ParagraphStyle(
        "KTSectionHeading",
        parent=styles["Heading3"],
        fontName="Helvetica-Bold",
        fontSize=9.5,
        leading=12,
        textColor=brand_navy,
        spaceBefore=0,
        spaceAfter=4,
    )
    callout_style = ParagraphStyle(
        "KTCallout",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12.5,
        textColor=brand_navy_soft,
    )

    store_name_raw = (store.store_name if store and store.store_name else "KT.artes").strip()
    store_name = _safe(store_name_raw)
    store_cnpj_raw = (
        store.cnpj if store and store.cnpj else settings.STORE_CNPJ
    ).strip()
    store_cnpj = _safe(store_cnpj_raw)
    tagline = _safe(
        store.tagline
        if store and store.tagline
        else "Personalizados, serviços gráficos e produção sob encomenda"
    )
    whatsapp_fmt = _fmt_phone(store.whatsapp_number if store else "")
    instagram_raw = (store.instagram_handle if store else "").strip()
    email_raw = (store.email if store else "").strip()
    address_raw = (store.address if store else "").strip()

    # 1. Cabeçalho Corporativo (174mm = 104mm + 70mm)
    if LOGO_PATH.exists():
        brand_visual: object = Image(
            str(LOGO_PATH), width=46 * mm, height=21 * mm, kind="proportional"
        )
    else:
        brand_visual = Paragraph(f"<b>{store_name}</b>", title_style)

    brand_meta_parts = []
    if store_cnpj:
        brand_meta_parts.append(f"CNPJ: {store_cnpj}")
    brand_meta_parts.append("ktartes.com.br")
    brand_meta_html = "  •  ".join(brand_meta_parts)

    header_right_lines = [
        f"<font color='#4BE1FF' size='9'><b>{_safe(doc_label)}</b></font>",
        f"<font color='#FFFFFF' size='16'><b>Nº {doc_number:04d}</b></font>",
        f"Emissão: <b>{_safe(issued_str)}</b>",
    ]
    if header_extra_line:
        header_right_lines.append(header_extra_line)
    header_right_lines.append(f"Status: <b>{_safe(status_str)}</b>")

    header_table = Table(
        [
            [
                brand_visual,
                Paragraph("<br/>".join(header_right_lines), header_right_style),
            ],
            [
                Paragraph(
                    f"{tagline}<br/><font color='#94A3B8' size='8'>{brand_meta_html}</font>",
                    subtitle_style,
                ),
                "",
            ],
        ],
        colWidths=[104 * mm, 70 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), brand_navy),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 14),
                ("RIGHTPADDING", (0, 0), (-1, -1), 14),
                ("TOPPADDING", (0, 0), (-1, 0), 12),
                ("BOTTOMPADDING", (0, 0), (0, 0), 3),
                ("TOPPADDING", (0, 1), (0, 1), 0),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 11),
                ("SPAN", (1, 0), (1, 1)),
                ("LINEBELOW", (0, -1), (0, -1), 3, brand_magenta),
                ("LINEBELOW", (1, -1), (1, -1), 3, brand_cyan),
            ]
        )
    )

    elements: list = [header_table, Spacer(1, 6 * mm)]

    # 2. Cards lado a lado: Dados do Cliente vs. Dados da Empresa (85 + 4 + 85 = 174mm)
    client_card_parts = [
        Paragraph("DADOS DO CLIENTE", card_kicker_blue),
        Paragraph(_safe(customer_name), card_title_style),
        Paragraph("<br/>".join(customer_details_lines), small_style),
    ]

    company_lines: list[str] = []
    if store_cnpj:
        company_lines.append(f"<b>CNPJ:</b> {store_cnpj}")
    if whatsapp_fmt:
        company_lines.append(f"<b>WhatsApp:</b> {_safe(whatsapp_fmt)}")
    if instagram_raw:
        company_lines.append(f"<b>Instagram:</b> {_safe(instagram_raw)}")
    if email_raw:
        company_lines.append(f"<b>E-mail:</b> {_safe(email_raw)}")
    if address_raw:
        company_lines.append(f"<b>Endereço:</b> {_safe(address_raw)}")

    company_card_parts = [
        Paragraph("DADOS DA EMPRESA", card_kicker_pink),
        Paragraph(store_name, card_title_style),
        Paragraph("<br/>".join(company_lines), small_style),
    ]

    cards_table = Table(
        [[client_card_parts, "", company_card_parts]],
        colWidths=[85 * mm, 4 * mm, 85 * mm],
    )
    cards_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BACKGROUND", (0, 0), (0, 0), brand_bg),
                ("BACKGROUND", (2, 0), (2, 0), brand_bg),
                ("BOX", (0, 0), (0, 0), 0.7, border_light),
                ("BOX", (2, 0), (2, 0), 0.7, border_light),
                ("LINEABOVE", (0, 0), (0, 0), 2, brand_cyan),
                ("LINEABOVE", (2, 0), (2, 0), 2, brand_magenta),
                ("LEFTPADDING", (0, 0), (0, 0), 10),
                ("RIGHTPADDING", (0, 0), (0, 0), 10),
                ("TOPPADDING", (0, 0), (0, 0), 8),
                ("BOTTOMPADDING", (0, 0), (0, 0), 9),
                ("LEFTPADDING", (2, 0), (2, 0), 10),
                ("RIGHTPADDING", (2, 0), (2, 0), 10),
                ("TOPPADDING", (2, 0), (2, 0), 8),
                ("BOTTOMPADDING", (2, 0), (2, 0), 9),
                ("LEFTPADDING", (1, 0), (1, 0), 0),
                ("RIGHTPADDING", (1, 0), (1, 0), 0),
            ]
        )
    )
    elements.append(cards_table)
    elements.append(Spacer(1, 6 * mm))

    # 3. Tabela de Itens (10 + 92 + 18 + 27 + 27 = 174mm)
    item_count = len(items)
    count_label = f"{item_count} {'item' if item_count == 1 else 'itens'}"
    elements.append(
        Paragraph(
            f"{_safe(items_section_title)} <font color='#64748B' size='8.5'>({count_label})</font>",
            section_heading_style,
        )
    )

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
                ("FONTSIZE", (0, 0), (-1, 0), 8.5),
                ("FONTSIZE", (0, 1), (-1, -1), 9),
                ("FONTNAME", (4, 1), (4, -1), "Helvetica-Bold"),
                ("TEXTCOLOR", (0, 1), (0, -1), text_muted),
                ("TEXTCOLOR", (2, 1), (-1, -1), text_dark),
                ("ALIGN", (0, 0), (0, -1), "CENTER"),
                ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("LINEBELOW", (0, 0), (-1, 0), 1.5, brand_cyan),
                ("LINEBELOW", (0, 1), (-1, -2), 0.5, border_subtle),
                ("BOX", (0, 0), (-1, -1), 0.7, border_light),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 7),
                ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    elements.append(items_table)
    elements.append(Spacer(1, 6 * mm))

    # 4. Condições Comerciais (esquerda 90mm) + Resumo Financeiro (direita 80mm) = 174mm com gutter 4mm
    conditions_box = Table(
        [
            [
                [
                    Paragraph(_safe(conditions_title).upper(), card_kicker_blue),
                    Paragraph("<br/>".join(conditions_lines), small_style),
                ]
            ]
        ],
        colWidths=[90 * mm],
    )
    conditions_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), brand_bg),
                ("BOX", (0, 0), (-1, -1), 0.6, border_light),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )

    totals_rows: list[list[str]] = [["Subtotal dos itens", _fmt_brl(subtotal_items)]]
    discount_row_idx: int | None = None
    if discount > 0:
        discount_row_idx = len(totals_rows)
        totals_rows.append(["Desconto", f"- {_fmt_brl(discount)}"])

    total_row_idx = len(totals_rows)
    totals_rows.append([total_label, _fmt_brl(total_amount)])

    if extra_totals:
        for label, val in extra_totals:
            totals_rows.append([label, val])

    totals_style_cmds: list = [
        ("ALIGN", (0, 0), (0, -1), "LEFT"),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("TEXTCOLOR", (0, 0), (-1, -1), text_dark),
        ("BOX", (0, 0), (-1, -1), 0.7, border_light),
        ("LINEBELOW", (0, 0), (-1, -2), 0.4, border_subtle),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        # Destaque principal no total
        ("BACKGROUND", (0, total_row_idx), (-1, total_row_idx), brand_navy),
        ("TEXTCOLOR", (0, total_row_idx), (-1, total_row_idx), colors.white),
        ("FONTNAME", (0, total_row_idx), (-1, total_row_idx), "Helvetica-Bold"),
        ("FONTSIZE", (0, total_row_idx), (-1, total_row_idx), 10.5),
        ("TOPPADDING", (0, total_row_idx), (-1, total_row_idx), 8),
        ("BOTTOMPADDING", (0, total_row_idx), (-1, total_row_idx), 8),
        ("LINEABOVE", (0, total_row_idx), (0, total_row_idx), 2, brand_magenta),
        ("LINEABOVE", (1, total_row_idx), (1, total_row_idx), 2, brand_cyan_light),
    ]
    if discount_row_idx is not None:
        totals_style_cmds.extend(
            [
                ("TEXTCOLOR", (0, discount_row_idx), (-1, discount_row_idx), emerald_dark),
                ("FONTNAME", (1, discount_row_idx), (1, discount_row_idx), "Helvetica-Bold"),
            ]
        )
    if extra_totals:
        for extra_idx in range(total_row_idx + 1, len(totals_rows)):
            totals_style_cmds.append(
                ("FONTNAME", (0, extra_idx), (-1, extra_idx), "Helvetica-Bold")
            )
            totals_style_cmds.append(
                ("BACKGROUND", (0, extra_idx), (-1, extra_idx), colors.HexColor("#F8FAFC"))
            )

    totals_table = Table(totals_rows, colWidths=[48 * mm, 32 * mm])
    totals_table.setStyle(TableStyle(totals_style_cmds))

    summary_wrapper = Table(
        [[conditions_box, "", totals_table]],
        colWidths=[90 * mm, 4 * mm, 80 * mm],
    )
    summary_wrapper.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    elements.append(KeepTogether(summary_wrapper))

    # 5. Observações específicas do documento (se houver)
    if notes and notes.strip():
        elements.append(Spacer(1, 5 * mm))
        notes_card = Table(
            [
                [
                    [
                        Paragraph("OBSERVAÇÕES DO PEDIDO", card_kicker_pink),
                        Paragraph(_safe_multiline(notes.strip()), small_style),
                    ]
                ]
            ],
            colWidths=[174 * mm],
        )
        notes_card.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#FFFBFD")),
                    ("BOX", (0, 0), (-1, -1), 0.6, border_light),
                    ("LINEBEFORE", (0, 0), (0, -1), 3, brand_magenta),
                    ("LEFTPADDING", (0, 0), (-1, -1), 10),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                    ("TOPPADDING", (0, 0), (-1, -1), 8),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
                ]
            )
        )
        elements.append(KeepTogether(notes_card))

    # 6. Chamada final de aprovação / agradecimento
    elements.append(Spacer(1, 6 * mm))
    callout_box = Table(
        [[Paragraph(closing_callout, callout_style)]],
        colWidths=[174 * mm],
    )
    callout_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#EFF6FF")),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#BFDBFE")),
                ("LINEBEFORE", (0, 0), (0, -1), 3, brand_cyan),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    elements.append(KeepTogether(callout_box))

    # Rodapé fixo institucional em todas as páginas
    footer_parts = [store_name_raw]
    if store_cnpj_raw:
        footer_parts.append(f"CNPJ {store_cnpj_raw}")
    footer_parts.append("ktartes.com.br")
    if whatsapp_fmt:
        footer_parts.append(f"WhatsApp {whatsapp_fmt}")
    if instagram_raw:
        footer_parts.append(instagram_raw)
    footer_text_base = "  •  ".join(footer_parts)

    def _draw_page_footer(canvas, doc_obj):
        canvas.saveState()
        page_width, _ = A4
        margin_x = 18 * mm
        line_y = 14.5 * mm

        # Linha sutil com destaque da paleta
        mid_x = page_width / 2
        canvas.setStrokeColor(brand_magenta)
        canvas.setLineWidth(1.0)
        canvas.line(margin_x, line_y, mid_x, line_y)
        canvas.setStrokeColor(brand_cyan)
        canvas.line(mid_x, line_y, page_width - margin_x, line_y)

        canvas.setFont("Helvetica", 7.8)
        canvas.setFillColor(text_muted)
        canvas.drawString(margin_x, 10 * mm, footer_text_base)
        canvas.drawRightString(
            page_width - margin_x, 10 * mm, f"Página {doc_obj.page}"
        )
        canvas.restoreState()

    doc.build(elements, onFirstPage=_draw_page_footer, onLaterPages=_draw_page_footer)
    return buffer.getvalue()


def generate_quote_pdf(quote: Quote, store: StoreSettings | None) -> bytes:
    validity_str = quote.valid_until.strftime("%d/%m/%Y") if quote.valid_until else "7 dias"
    phone_fmt = _fmt_phone(quote.customer_phone) or "Não informado"
    whatsapp_fmt = _fmt_phone(store.whatsapp_number if store else "") or "nosso WhatsApp"

    return _build_document_pdf(
        doc_label="ORÇAMENTO",
        doc_number=quote.quote_number,
        issued_str=_fmt_local_date(quote.created_at),
        status_str=QUOTE_STATUS_LABELS.get(quote.status, quote.status),
        header_extra_line=f"Validade: <b>{_safe(validity_str)}</b>",
        customer_name=quote.customer_name,
        customer_details_lines=[
            f"<b>Telefone / WhatsApp:</b> {_safe(phone_fmt)}",
            f"<b>Validade da proposta:</b> {_safe(validity_str)}",
        ],
        items=quote.items,
        items_section_title="ITENS DO ORÇAMENTO",
        discount=quote.discount,
        total_amount=quote.total_amount,
        total_label="TOTAL DO ORÇAMENTO",
        conditions_title="Condições Comerciais",
        conditions_lines=[
            f"• <b>Validade:</b> proposta válida até {_safe(validity_str)}.",
            "• <b>Produção:</b> iniciada após aprovação da arte e confirmação do sinal/pagamento.",
            "• <b>Pagamento:</b> PIX, dinheiro ou cartão (consulte condições).",
        ],
        notes=quote.notes,
        closing_callout=(
            f"<b>Como aprovar este orçamento:</b> responda confirmando pelo WhatsApp "
            f"<b>{_safe(whatsapp_fmt)}</b> informando o código "
            f"<b>#{quote.quote_number:04d}</b>."
        ),
        store=store,
    )


def generate_sale_receipt_pdf(sale: Sale, store: StoreSettings | None) -> bytes:
    payment_str = PAYMENT_LABELS.get(sale.payment_method, sale.payment_method)
    channel_str = CHANNEL_LABELS.get(sale.channel, sale.channel)
    status_label = SALE_STATUS_LABELS.get(sale.status, sale.status)

    extra_totals: list[tuple[str, str]] = [
        ("Valor pago", _fmt_brl(sale.amount_paid)),
    ]
    if sale.balance_due > 0:
        extra_totals.append(("Saldo restante", _fmt_brl(sale.balance_due)))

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
        status_str=status_label,
        customer_name=sale.customer_name,
        customer_details_lines=[
            f"<b>Canal de atendimento:</b> {_safe(channel_str)}",
            f"<b>Forma de pagamento:</b> {_safe(payment_str)}",
            f"<b>Situação:</b> {_safe(status_label)}",
        ],
        items=sale.items,
        items_section_title="ITENS DO PEDIDO",
        discount=sale.discount,
        total_amount=sale.total_amount,
        total_label="TOTAL DO PEDIDO",
        extra_totals=extra_totals,
        conditions_title="Comprovante de Pedido",
        conditions_lines=[
            f"• <b>Situação atual:</b> {_safe(status_label)}.",
            f"• <b>Última forma de pgto:</b> {_safe(payment_str)}.",
            "• Documento sem valor fiscal, emitido para controle e acompanhamento do pedido.",
        ],
        notes=combined_notes,
        closing_callout=(
            "<b>Obrigado pela preferência!</b> Guarde este comprovante para acompanhamento "
            "da produção e retirada/entrega do seu pedido."
        ),
        store=store,
    )
