import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class RawMaterialCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    unit: str = Field(min_length=1, max_length=20)
    minimum_stock: Decimal = Field(default=Decimal("0"), ge=0, max_digits=12, decimal_places=3)
    average_cost: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=4)
    initial_stock: Decimal = Field(default=Decimal("0"), ge=0, max_digits=12, decimal_places=3)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome da matéria-prima não pode ficar em branco.")
        return cleaned

    @field_validator("unit")
    @classmethod
    def validate_unit(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not cleaned:
            raise ValueError("A unidade de medida não pode ficar em branco.")
        return cleaned


class RawMaterialUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=150)
    unit: str | None = Field(default=None, min_length=1, max_length=20)
    minimum_stock: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=3)
    average_cost: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=4)
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome da matéria-prima não pode ficar em branco.")
        return cleaned

    @field_validator("unit")
    @classmethod
    def validate_unit(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip().lower()
        if not cleaned:
            raise ValueError("A unidade de medida não pode ficar em branco.")
        return cleaned


class RawMaterialResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    unit: str
    minimum_stock: Decimal
    average_cost: Decimal | None
    current_stock: Decimal = Decimal("0")
    is_low_stock: bool = False
    is_active: bool
    created_at: datetime
    updated_at: datetime


StockMovementType = Literal["entry", "exit", "production_consumption", "adjustment_in", "adjustment_out"]


class StockMovementCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    movement_type: StockMovementType
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)
    unit_cost: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=4)
    supplier_id: uuid.UUID | None = None
    production_order_id: uuid.UUID | None = None
    notes: str | None = Field(default=None, max_length=500)


class StockMovementResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    raw_material_id: uuid.UUID
    raw_material_name: str | None = None
    raw_material_unit: str | None = None
    movement_type: str
    quantity: Decimal
    unit_cost: Decimal | None
    supplier_id: uuid.UUID | None
    supplier_name: str | None = None
    production_order_id: uuid.UUID | None
    notes: str | None
    created_at: datetime
