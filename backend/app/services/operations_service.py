from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import ConflictError, NotFoundError, ValidationDomainError
from app.models.cash_register import CashMovement, CashRegister
from app.models.production_order import ProductionOrder
from app.models.quote import Quote, QuoteItem
from app.models.raw_material import RawMaterial
from app.models.sale import Sale, SaleItem, SalePayment
from app.models.stock_movement import StockMovement
from app.schemas.operations import (
    CashMovementCreate,
    CashRegisterCloseRequest,
    CashRegisterOpenRequest,
    CashRegisterResponse,
    ConsumedMaterialItem,
    DocumentItemInput,
    ProductionConsumeMaterialRequest,
    ProductionOrderCreate,
    ProductionOrderResponse,
    ProductionOrderUpdate,
    QuoteConvertRequest,
    QuoteCreate,
    QuoteUpdate,
    SaleCreate,
    SalePaymentCreate,
    SaleStatusUpdate,
)
from app.schemas.raw_material import StockMovementCreate
from app.services.raw_material_service import RawMaterialService


def _calculate_items_and_total(
    items: list[DocumentItemInput], discount: Decimal
) -> tuple[list[dict], Decimal]:
    prepared = []
    subtotal_sum = Decimal("0")
    for item in items:
        subtotal = (item.quantity * item.unit_price).quantize(Decimal("0.01"))
        subtotal_sum += subtotal
        prepared.append(
            {
                "product_id": item.product_id,
                "description": item.description,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "subtotal": subtotal,
            }
        )
    if discount > subtotal_sum:
        raise ValidationDomainError("O desconto não pode ser maior que o subtotal dos itens.")
    total = (subtotal_sum - discount).quantize(Decimal("0.01"))
    return prepared, total


def _resolve_initial_payment(
    requested_status: str, total_amount: Decimal, initial_payment: Decimal | None
) -> tuple[str, Decimal, str]:
    if requested_status == "pending" or total_amount <= 0:
        return ("paid" if total_amount == 0 and requested_status == "paid" else "pending", Decimal("0.00"), "")
    if requested_status == "paid":
        return ("paid", total_amount, "Pagamento integral")
    # requested_status == "partial"
    if initial_payment is None or initial_payment <= 0:
        raise ValidationDomainError(
            "Para pagamento parcial (sinal), informe o valor recebido de entrada."
        )
    if initial_payment > total_amount:
        raise ValidationDomainError(
            "O valor do sinal não pode ser maior que o total do pedido."
        )
    if initial_payment == total_amount:
        return ("paid", total_amount, "Pagamento integral")
    return ("partial", initial_payment.quantize(Decimal("0.01")), "Sinal / Entrada")


class CashRegisterService:
    def __init__(self, db: Session):
        self.db = db

    def get_open_register(self) -> CashRegister | None:
        stmt = (
            select(CashRegister)
            .options(selectinload(CashRegister.movements))
            .where(CashRegister.status == "open")
            .order_by(CashRegister.opened_at.desc())
            .limit(1)
        )
        return self.db.scalar(stmt)

    def to_response(self, register: CashRegister) -> CashRegisterResponse:
        inflows = sum(
            (m.amount for m in register.movements if m.movement_type == "inflow"),
            Decimal("0"),
        )
        outflows = sum(
            (m.amount for m in register.movements if m.movement_type == "outflow"),
            Decimal("0"),
        )
        current_balance = register.opening_balance + inflows - outflows
        return CashRegisterResponse(
            id=register.id,
            opened_at=register.opened_at,
            closed_at=register.closed_at,
            opening_balance=register.opening_balance,
            total_inflows=inflows,
            total_outflows=outflows,
            current_balance=current_balance,
            expected_closing_balance=register.expected_closing_balance,
            counted_closing_balance=register.counted_closing_balance,
            difference=register.difference,
            status=register.status,
            notes=register.notes,
            closing_notes=register.closing_notes,
            movements=register.movements,
        )

    def open_register(self, payload: CashRegisterOpenRequest) -> CashRegisterResponse:
        if self.get_open_register():
            raise ConflictError("Já existe um caixa aberto. Feche-o antes de abrir outro.")

        register = CashRegister(
            opening_balance=payload.opening_balance,
            status="open",
            notes=payload.notes,
        )
        self.db.add(register)
        self.db.commit()
        self.db.refresh(register)
        return self.to_response(register)

    def add_movement(
        self,
        payload: CashMovementCreate,
        *,
        sale_id: uuid.UUID | None = None,
        commit: bool = True,
    ) -> CashMovement:
        register = self.get_open_register()
        if not register:
            raise ValidationDomainError(
                "Não há caixa aberto no momento. Abra o caixa antes de registrar movimentações."
            )

        movement = CashMovement(
            cash_register_id=register.id,
            movement_type=payload.movement_type,
            category=payload.category,
            amount=payload.amount,
            payment_method=payload.payment_method,
            description=payload.description,
            sale_id=sale_id,
        )
        self.db.add(movement)
        if commit:
            self.db.commit()
            self.db.refresh(movement)
        else:
            self.db.flush()
        return movement

    def record_payment_inflow_if_open(
        self,
        sale: Sale,
        amount: Decimal,
        payment_method: str,
        label: str = "Pagamento",
    ) -> None:
        if amount <= 0:
            return
        register = self.get_open_register()
        if not register:
            return
        self.db.add(
            CashMovement(
                cash_register_id=register.id,
                movement_type="inflow",
                category="sale",
                amount=amount,
                payment_method=payment_method,
                description=f"{label} Venda #{sale.sale_number:04d} - {sale.customer_name}",
                sale_id=sale.id,
            )
        )

    def record_sale_refund_if_open(self, sale: Sale, amount: Decimal) -> None:
        if amount <= 0:
            return
        register = self.get_open_register()
        if not register:
            return
        self.db.add(
            CashMovement(
                cash_register_id=register.id,
                movement_type="outflow",
                category="refund",
                amount=amount,
                payment_method=sale.payment_method,
                description=f"Estorno Venda #{sale.sale_number:04d} - {sale.customer_name}",
                sale_id=sale.id,
            )
        )

    def close_register(self, payload: CashRegisterCloseRequest) -> CashRegisterResponse:
        register = self.get_open_register()
        if not register:
            raise ValidationDomainError("Não há caixa aberto para fechar.")

        inflows = sum(
            (m.amount for m in register.movements if m.movement_type == "inflow"),
            Decimal("0"),
        )
        outflows = sum(
            (m.amount for m in register.movements if m.movement_type == "outflow"),
            Decimal("0"),
        )
        expected = register.opening_balance + inflows - outflows
        difference = payload.counted_closing_balance - expected

        register.closed_at = datetime.now(timezone.utc)
        register.expected_closing_balance = expected
        register.counted_closing_balance = payload.counted_closing_balance
        register.difference = difference
        register.status = "closed"
        register.closing_notes = payload.closing_notes

        self.db.commit()
        self.db.refresh(register)
        return self.to_response(register)

    def list_history(self, limit: int = 30) -> list[CashRegisterResponse]:
        stmt = (
            select(CashRegister)
            .options(selectinload(CashRegister.movements))
            .order_by(CashRegister.opened_at.desc())
            .limit(limit)
        )
        registers = list(self.db.scalars(stmt).all())
        return [self.to_response(r) for r in registers]


class QuoteService:
    def __init__(self, db: Session):
        self.db = db

    def get(self, quote_id: uuid.UUID) -> Quote:
        stmt = select(Quote).options(selectinload(Quote.items)).where(Quote.id == quote_id)
        quote = self.db.scalar(stmt)
        if not quote:
            raise NotFoundError("Orçamento não encontrado.")
        return quote

    def list(self, *, status_filter: str | None = None, search: str | None = None) -> list[Quote]:
        stmt = (
            select(Quote)
            .options(selectinload(Quote.items))
            .order_by(Quote.created_at.desc())
        )
        if status_filter:
            stmt = stmt.where(Quote.status == status_filter)
        if search:
            term = f"%{search.strip()}%"
            stmt = stmt.where(Quote.customer_name.ilike(term))
        return list(self.db.scalars(stmt).all())

    def create(self, payload: QuoteCreate) -> Quote:
        prepared_items, total = _calculate_items_and_total(payload.items, payload.discount)
        quote = Quote(
            customer_id=payload.customer_id,
            customer_name=payload.customer_name,
            customer_phone=payload.customer_phone,
            status=payload.status,
            discount=payload.discount,
            total_amount=total,
            valid_until=payload.valid_until,
            notes=payload.notes,
            items=[QuoteItem(**item) for item in prepared_items],
        )
        self.db.add(quote)
        self.db.commit()
        return self.get(quote.id)

    def update(self, quote_id: uuid.UUID, payload: QuoteUpdate) -> Quote:
        quote = self.get(quote_id)
        if quote.status == "converted":
            raise ValidationDomainError(
                "Orçamentos já convertidos em venda não podem ser editados."
            )

        updates = payload.model_dump(exclude_unset=True)
        items_input = payload.items
        updates.pop("items", None)

        for field, value in updates.items():
            setattr(quote, field, value)

        if items_input is not None:
            prepared_items, total = _calculate_items_and_total(items_input, quote.discount)
            quote.items.clear()
            for item in prepared_items:
                quote.items.append(QuoteItem(**item))
            quote.total_amount = total
        elif "discount" in updates:
            subtotal_sum = sum((i.subtotal for i in quote.items), Decimal("0"))
            if quote.discount > subtotal_sum:
                raise ValidationDomainError(
                    "O desconto não pode ser maior que o subtotal dos itens."
                )
            quote.total_amount = (subtotal_sum - quote.discount).quantize(Decimal("0.01"))

        self.db.commit()
        return self.get(quote.id)

    def delete(self, quote_id: uuid.UUID) -> None:
        quote = self.get(quote_id)
        if quote.status == "converted":
            raise ValidationDomainError(
                "Não é possível excluir um orçamento já convertido em venda."
            )
        self.db.delete(quote)
        self.db.commit()

    def convert_to_sale(self, quote_id: uuid.UUID, payload: QuoteConvertRequest) -> Sale:
        quote = self.get(quote_id)
        if quote.status == "converted":
            raise ConflictError("Este orçamento já foi convertido em venda.")
        if quote.status == "rejected":
            raise ValidationDomainError("Orçamentos recusados não podem ser convertidos.")

        final_status, paid_now, pay_label = _resolve_initial_payment(
            payload.status, quote.total_amount, payload.initial_payment
        )

        sale = Sale(
            customer_id=quote.customer_id,
            customer_name=quote.customer_name,
            quote_id=quote.id,
            channel=payload.channel,
            payment_method=payload.payment_method,
            status=final_status,
            discount=quote.discount,
            total_amount=quote.total_amount,
            amount_paid=paid_now,
            notes=payload.notes or quote.notes,
            items=[
                SaleItem(
                    product_id=item.product_id,
                    description=item.description,
                    quantity=item.quantity,
                    unit_price=item.unit_price,
                    subtotal=item.subtotal,
                )
                for item in quote.items
            ],
        )
        quote.status = "converted"
        self.db.add(sale)
        self.db.flush()

        if paid_now > 0:
            self.db.add(
                SalePayment(
                    sale_id=sale.id,
                    amount=paid_now,
                    payment_method=sale.payment_method,
                    notes=pay_label,
                )
            )
            CashRegisterService(self.db).record_payment_inflow_if_open(
                sale, paid_now, sale.payment_method, pay_label
            )

        if payload.create_production_order:
            summary = ", ".join(f"{item.description}" for item in quote.items[:3])
            if len(quote.items) > 3:
                summary += f" (+{len(quote.items) - 3} itens)"
            self.db.add(
                ProductionOrder(
                    sale_id=sale.id,
                    customer_id=sale.customer_id,
                    customer_name=sale.customer_name,
                    title=f"Pedido #{sale.sale_number:04d} - {summary[:140]}",
                    description=quote.notes,
                    status="pending",
                    due_date=payload.production_due_date,
                )
            )

        self.db.commit()
        return SaleService(self.db).get(sale.id)


class SaleService:
    def __init__(self, db: Session):
        self.db = db

    def get(self, sale_id: uuid.UUID) -> Sale:
        stmt = (
            select(Sale)
            .options(selectinload(Sale.items), selectinload(Sale.payments))
            .where(Sale.id == sale_id)
            .execution_options(populate_existing=True)
        )
        sale = self.db.scalar(stmt)
        if not sale:
            raise NotFoundError("Venda não encontrada.")
        return sale

    def list(
        self,
        *,
        status_filter: str | None = None,
        channel_filter: str | None = None,
        search: str | None = None,
    ) -> list[Sale]:
        stmt = (
            select(Sale)
            .options(selectinload(Sale.items), selectinload(Sale.payments))
            .order_by(Sale.created_at.desc())
        )
        if status_filter:
            stmt = stmt.where(Sale.status == status_filter)
        if channel_filter:
            stmt = stmt.where(Sale.channel == channel_filter)
        if search:
            term = f"%{search.strip()}%"
            stmt = stmt.where(Sale.customer_name.ilike(term))
        return list(self.db.scalars(stmt).all())

    def create(self, payload: SaleCreate) -> Sale:
        prepared_items, total = _calculate_items_and_total(payload.items, payload.discount)
        final_status, paid_now, pay_label = _resolve_initial_payment(
            payload.status, total, payload.initial_payment
        )
        sale = Sale(
            customer_id=payload.customer_id,
            customer_name=payload.customer_name,
            channel=payload.channel,
            payment_method=payload.payment_method,
            status=final_status,
            discount=payload.discount,
            total_amount=total,
            amount_paid=paid_now,
            notes=payload.notes,
            items=[SaleItem(**item) for item in prepared_items],
        )
        self.db.add(sale)
        self.db.flush()

        if paid_now > 0:
            self.db.add(
                SalePayment(
                    sale_id=sale.id,
                    amount=paid_now,
                    payment_method=sale.payment_method,
                    notes=pay_label,
                )
            )
            CashRegisterService(self.db).record_payment_inflow_if_open(
                sale, paid_now, sale.payment_method, pay_label
            )

        if payload.create_production_order:
            title = payload.production_title or (
                f"Pedido #{sale.sale_number:04d} - {prepared_items[0]['description'][:120]}"
            )
            self.db.add(
                ProductionOrder(
                    sale_id=sale.id,
                    customer_id=sale.customer_id,
                    customer_name=sale.customer_name,
                    title=title,
                    description=payload.notes,
                    status="pending",
                    due_date=payload.production_due_date,
                )
            )

        self.db.commit()
        return self.get(sale.id)

    def add_payment(self, sale_id: uuid.UUID, payload: SalePaymentCreate) -> Sale:
        sale = self.get(sale_id)
        if sale.status == "cancelled":
            raise ValidationDomainError(
                "Não é possível registrar pagamento em uma venda cancelada."
            )
        remaining = sale.balance_due
        if remaining <= 0:
            raise ValidationDomainError("Esta venda já está totalmente quitada.")
        if payload.amount > remaining:
            raise ValidationDomainError(
                f"O valor informado excede o saldo restante (R$ {remaining:.2f})."
            )

        new_paid = (sale.amount_paid + payload.amount).quantize(Decimal("0.01"))
        sale.amount_paid = new_paid
        sale.payment_method = payload.payment_method
        sale.status = "paid" if new_paid >= sale.total_amount else "partial"

        note = payload.notes or (
            "Quitação final" if sale.status == "paid" else "Pagamento parcial"
        )
        sale.payments.append(
            SalePayment(
                amount=payload.amount,
                payment_method=payload.payment_method,
                notes=note,
            )
        )
        CashRegisterService(self.db).record_payment_inflow_if_open(
            sale, payload.amount, payload.payment_method, note
        )
        self.db.commit()
        return self.get(sale.id)

    def update_status(self, sale_id: uuid.UUID, payload: SaleStatusUpdate) -> Sale:
        sale = self.get(sale_id)
        previous_status = sale.status
        cash_service = CashRegisterService(self.db)

        if payload.payment_method:
            sale.payment_method = payload.payment_method

        if payload.status == "paid" and previous_status != "paid":
            remaining = sale.balance_due
            if remaining > 0:
                sale.amount_paid = sale.total_amount
                label = "Quitação final" if previous_status == "partial" else "Pagamento integral"
                sale.payments.append(
                    SalePayment(
                        amount=remaining,
                        payment_method=sale.payment_method,
                        notes=label,
                    )
                )
                cash_service.record_payment_inflow_if_open(
                    sale, remaining, sale.payment_method, label
                )
            sale.status = "paid"
        elif payload.status == "cancelled" and previous_status != "cancelled":
            if sale.amount_paid > 0:
                cash_service.record_sale_refund_if_open(sale, sale.amount_paid)
            sale.status = "cancelled"
        else:
            sale.status = payload.status

        self.db.commit()
        return self.get(sale.id)


class ProductionService:
    def __init__(self, db: Session):
        self.db = db

    def _load_consumed(self, order_ids: list[uuid.UUID]) -> dict[uuid.UUID, list[ConsumedMaterialItem]]:
        if not order_ids:
            return {}
        stmt = (
            select(StockMovement, RawMaterial.name, RawMaterial.unit)
            .join(RawMaterial, StockMovement.raw_material_id == RawMaterial.id)
            .where(StockMovement.production_order_id.in_(order_ids))
            .order_by(StockMovement.created_at.desc())
        )
        rows = self.db.execute(stmt).all()
        grouped: dict[uuid.UUID, list[ConsumedMaterialItem]] = {}
        for mov, mat_name, mat_unit in rows:
            if mov.production_order_id is None:
                continue
            grouped.setdefault(mov.production_order_id, []).append(
                ConsumedMaterialItem(
                    movement_id=mov.id,
                    raw_material_id=mov.raw_material_id,
                    raw_material_name=mat_name,
                    unit=mat_unit,
                    quantity=mov.quantity,
                    notes=mov.notes,
                    created_at=mov.created_at,
                )
            )
        return grouped

    def _to_response(
        self, order: ProductionOrder, consumed: list[ConsumedMaterialItem]
    ) -> ProductionOrderResponse:
        return ProductionOrderResponse(
            id=order.id,
            order_number=order.order_number,
            sale_id=order.sale_id,
            customer_id=order.customer_id,
            customer_name=order.customer_name,
            title=order.title,
            description=order.description,
            status=order.status,
            due_date=order.due_date,
            notes=order.notes,
            consumed_materials=consumed,
            created_at=order.created_at,
            updated_at=order.updated_at,
        )

    def list(
        self, *, status_filter: str | None = None, search: str | None = None
    ) -> list[ProductionOrderResponse]:
        stmt = select(ProductionOrder).order_by(
            ProductionOrder.due_date.asc().nullslast(),
            ProductionOrder.created_at.desc(),
        )
        if status_filter:
            stmt = stmt.where(ProductionOrder.status == status_filter)
        if search:
            term = f"%{search.strip()}%"
            stmt = stmt.where(
                ProductionOrder.title.ilike(term)
                | ProductionOrder.customer_name.ilike(term)
            )
        orders = list(self.db.scalars(stmt).all())
        consumed_map = self._load_consumed([o.id for o in orders])
        return [self._to_response(o, consumed_map.get(o.id, [])) for o in orders]

    def get(self, order_id: uuid.UUID) -> ProductionOrderResponse:
        order = self.db.get(ProductionOrder, order_id)
        if not order:
            raise NotFoundError("Ordem de produção não encontrada.")
        consumed = self._load_consumed([order.id]).get(order.id, [])
        return self._to_response(order, consumed)

    def create(self, payload: ProductionOrderCreate) -> ProductionOrderResponse:
        order = ProductionOrder(**payload.model_dump())
        self.db.add(order)
        self.db.commit()
        self.db.refresh(order)
        return self._to_response(order, [])

    def update(
        self, order_id: uuid.UUID, payload: ProductionOrderUpdate
    ) -> ProductionOrderResponse:
        order = self.db.get(ProductionOrder, order_id)
        if not order:
            raise NotFoundError("Ordem de produção não encontrada.")
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(order, field, value)
        self.db.commit()
        self.db.refresh(order)
        return self.get(order.id)

    def consume_material(
        self, order_id: uuid.UUID, payload: ProductionConsumeMaterialRequest
    ) -> ProductionOrderResponse:
        order = self.db.get(ProductionOrder, order_id)
        if not order:
            raise NotFoundError("Ordem de produção não encontrada.")

        material_service = RawMaterialService(self.db)
        material_service.register_movement(
            payload.raw_material_id,
            StockMovementCreate(
                movement_type="production_consumption",
                quantity=payload.quantity,
                production_order_id=order.id,
                notes=payload.notes or f"Consumo na OP #{order.order_number:04d} - {order.title}",
            ),
            commit=True,
        )
        return self.get(order.id)
