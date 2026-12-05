import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Index,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class RawMaterial(Base):
    __tablename__ = "raw_materials"

    __table_args__ = (
        CheckConstraint(
            "minimum_stock >= 0",
            name="ck_raw_material_minimum_stock",
        ),
        CheckConstraint(
            "average_cost IS NULL OR average_cost >= 0",
            name="ck_raw_material_average_cost",
        ),
        CheckConstraint(
            "length(trim(name)) > 0",
            name="ck_raw_material_name_not_blank",
        ),
        CheckConstraint(
            "length(trim(unit)) > 0",
            name="ck_raw_material_unit_not_blank",
        ),
        Index(
            "uq_raw_materials_active_name",
            func.lower(func.trim(text("name"))),
            unique=True,
            postgresql_where=text("is_active = true"),
        ),
        Index("ix_raw_materials_is_active", "is_active"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )
    unit: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )
    minimum_stock: Mapped[Decimal] = mapped_column(
        Numeric(12, 3),
        nullable=False,
        default=Decimal("0"),
        server_default="0",
    )
    average_cost: Mapped[Decimal | None] = mapped_column(
        Numeric(12, 4),
        nullable=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default="true",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
