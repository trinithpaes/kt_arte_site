import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

QuoteStatus = Literal["draft", "sent", "approved", "rejected", "converted"]
SaleChannel = Literal["in_person", "whatsapp", "quote"]
PaymentMethod = Literal["pix", "cash", "credit_card", "debit_card", "transfer", "other"]
SaleStatus = Literal["paid", "partial", "pending", "cancelled"]
ProductionStatus = Literal["pending", "in_production", "finished", "delivered", "cancelled"]
CashMovementType = Literal["inflow", "outflow"]
CashMovementCategory = Literal[
    "sale", "manual_inflow", "expense", "withdrawal", "supply", "refund"
]


class DocumentItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: uuid.UUID | None = None
    description: str = Field(min_length=1, max_length=255)
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)
    unit_price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)

    @field_validator("description")
    @classmethod
    def validate_description(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("A descrição do item não pode ficar em branco.")
        return cleaned


class DocumentItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product_id: uuid.UUID | None
    description: str
    quantity: Decimal
    unit_price: Decimal
    subtotal: Decimal


class QuoteCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer_id: uuid.UUID | None = None
    customer_name: str = Field(min_length=1, max_length=150)
    customer_phone: str | None = Field(default=None, max_length=30)
    status: QuoteStatus = "draft"
    discount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=12, decimal_places=2)
    valid_until: date | None = None
    notes: str | None = None
    items: list[DocumentItemInput] = Field(min_length=1)

    @field_validator("customer_name")
    @classmethod
    def validate_customer_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Informe o nome do cliente.")
        return cleaned


class QuoteUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer_id: uuid.UUID | None = None
    customer_name: str | None = Field(default=None, min_length=1, max_length=150)
    customer_phone: str | None = Field(default=None, max_length=30)
    status: QuoteStatus | None = None
    discount: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    valid_until: date | None = None
    notes: str | None = None
    items: list[DocumentItemInput] | None = Field(default=None, min_length=1)


class QuoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    quote_number: int
    customer_id: uuid.UUID | None
    customer_name: str
    customer_phone: str | None
    status: str
    discount: Decimal
    total_amount: Decimal
    valid_until: date | None
    notes: str | None
    items: list[DocumentItemResponse]
    created_at: datetime
    updated_at: datetime


class QuoteConvertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    channel: SaleChannel = "quote"
    payment_method: PaymentMethod = "pix"
    status: Literal["paid", "partial", "pending"] = "paid"
    initial_payment: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    create_production_order: bool = True
    production_due_date: date | None = None
    notes: str | None = None


class SaleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer_id: uuid.UUID | None = None
    customer_name: str = Field(min_length=1, max_length=150)
    channel: SaleChannel = "in_person"
    payment_method: PaymentMethod = "pix"
    status: Literal["paid", "partial", "pending"] = "paid"
    initial_payment: Decimal | None = Field(default=None, gt=0, max_digits=12, decimal_places=2)
    discount: Decimal = Field(default=Decimal("0"), ge=0, max_digits=12, decimal_places=2)
    notes: str | None = None
    items: list[DocumentItemInput] = Field(min_length=1)
    create_production_order: bool = False
    production_title: str | None = Field(default=None, max_length=200)
    production_due_date: date | None = None

    @field_validator("customer_name")
    @classmethod
    def validate_customer_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Informe o nome do cliente.")
        return cleaned


class SalePaymentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    payment_method: PaymentMethod = "pix"
    notes: str | None = Field(default=None, max_length=255)


class SalePaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    amount: Decimal
    payment_method: str
    notes: str | None
    created_at: datetime


class SaleStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: SaleStatus
    payment_method: PaymentMethod | None = None


class SaleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    sale_number: int
    customer_id: uuid.UUID | None
    customer_name: str
    quote_id: uuid.UUID | None
    channel: str
    payment_method: str
    status: str
    discount: Decimal
    total_amount: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    notes: str | None
    items: list[DocumentItemResponse]
    payments: list[SalePaymentResponse] = []
    created_at: datetime
    updated_at: datetime


class ProductionOrderCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sale_id: uuid.UUID | None = None
    customer_id: uuid.UUID | None = None
    customer_name: str = Field(min_length=1, max_length=150)
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    status: ProductionStatus = "pending"
    due_date: date | None = None
    notes: str | None = None


class ProductionOrderUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer_name: str | None = Field(default=None, min_length=1, max_length=150)
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    status: ProductionStatus | None = None
    due_date: date | None = None
    notes: str | None = None


class ProductionConsumeMaterialRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    raw_material_id: uuid.UUID
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)
    notes: str | None = Field(default=None, max_length=300)


class ConsumedMaterialItem(BaseModel):
    movement_id: uuid.UUID
    raw_material_id: uuid.UUID
    raw_material_name: str
    unit: str
    quantity: Decimal
    notes: str | None
    created_at: datetime


class ProductionOrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_number: int
    tracking_code: str
    sale_id: uuid.UUID | None
    customer_id: uuid.UUID | None
    customer_name: str
    title: str
    description: str | None
    status: str
    due_date: date | None
    recipe_applied_at: datetime | None = None
    notes: str | None
    consumed_materials: list[ConsumedMaterialItem] = []
    created_at: datetime
    updated_at: datetime


class PublicOrderTrackingResponse(BaseModel):
    tracking_code: str
    order_number: int
    customer_name: str
    title: str
    status: str
    due_date: date | None
    created_at: datetime
    updated_at: datetime
    store_name: str
    store_whatsapp: str


class RecipePreviewItem(BaseModel):
    raw_material_id: uuid.UUID
    raw_material_name: str
    unit: str
    required_quantity: Decimal
    current_stock: Decimal
    has_enough_stock: bool
    missing_quantity: Decimal


class RecipePreviewResponse(BaseModel):
    order_id: uuid.UUID
    already_applied: bool
    recipe_applied_at: datetime | None = None
    source_description: str
    items: list[RecipePreviewItem] = []
    can_apply_all: bool = True


class ApplyRecipeItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    raw_material_id: uuid.UUID
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)


class ApplyRecipeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[ApplyRecipeItemInput] = Field(min_length=1)
    notes: str | None = Field(default=None, max_length=300)
    allow_reapply: bool = False


class CashRegisterOpenRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    opening_balance: Decimal = Field(default=Decimal("0"), ge=0, max_digits=12, decimal_places=2)
    notes: str | None = None


class CashMovementCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    movement_type: CashMovementType
    category: CashMovementCategory = "manual_inflow"
    amount: Decimal = Field(gt=0, max_digits=12, decimal_places=2)
    payment_method: PaymentMethod = "cash"
    description: str = Field(min_length=1, max_length=255)


class CashRegisterCloseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    counted_closing_balance: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    closing_notes: str | None = None


class CashMovementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    cash_register_id: uuid.UUID
    movement_type: str
    category: str
    amount: Decimal
    payment_method: str
    description: str
    sale_id: uuid.UUID | None
    created_at: datetime


class CashRegisterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    opened_at: datetime
    closed_at: datetime | None
    opening_balance: Decimal
    total_inflows: Decimal = Decimal("0")
    total_outflows: Decimal = Decimal("0")
    current_balance: Decimal = Decimal("0")
    expected_closing_balance: Decimal | None
    counted_closing_balance: Decimal | None
    difference: Decimal | None
    status: str
    notes: str | None
    closing_notes: str | None
    movements: list[CashMovementResponse] = []
