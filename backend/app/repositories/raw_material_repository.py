from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.raw_material import RawMaterial
from app.models.stock_movement import StockMovement

INFLOW_TYPES = ("entry", "adjustment_in")
OUTFLOW_TYPES = ("exit", "production_consumption", "adjustment_out")


class RawMaterialRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, material_id: uuid.UUID) -> RawMaterial | None:
        return self.db.get(RawMaterial, material_id)

    def get_active_by_name(
        self, name: str, exclude_id: uuid.UUID | None = None
    ) -> RawMaterial | None:
        stmt = select(RawMaterial).where(
            RawMaterial.is_active.is_(True),
            func.lower(func.trim(RawMaterial.name)) == name.strip().lower(),
        )
        if exclude_id is not None:
            stmt = stmt.where(RawMaterial.id != exclude_id)
        return self.db.scalar(stmt)

    def list(
        self,
        *,
        include_inactive: bool = False,
        search: str | None = None,
    ) -> list[RawMaterial]:
        stmt = select(RawMaterial).order_by(RawMaterial.is_active.desc(), RawMaterial.name.asc())
        if not include_inactive:
            stmt = stmt.where(RawMaterial.is_active.is_(True))
        if search:
            term = f"%{search.strip()}%"
            stmt = stmt.where(RawMaterial.name.ilike(term))
        return list(self.db.scalars(stmt).all())

    def get_stock_map(self, material_ids: list[uuid.UUID] | None = None) -> dict[uuid.UUID, Decimal]:
        delta = case(
            (StockMovement.movement_type.in_(INFLOW_TYPES), StockMovement.quantity),
            (StockMovement.movement_type.in_(OUTFLOW_TYPES), -StockMovement.quantity),
            else_=Decimal("0"),
        )
        stmt = select(
            StockMovement.raw_material_id,
            func.coalesce(func.sum(delta), Decimal("0")),
        ).group_by(StockMovement.raw_material_id)
        if material_ids is not None:
            if not material_ids:
                return {}
            stmt = stmt.where(StockMovement.raw_material_id.in_(material_ids))
        rows = self.db.execute(stmt).all()
        return {row[0]: Decimal(row[1]) for row in rows}

    def get_current_stock(self, material_id: uuid.UUID) -> Decimal:
        return self.get_stock_map([material_id]).get(material_id, Decimal("0"))

    def add(self, material: RawMaterial) -> RawMaterial:
        self.db.add(material)
        self.db.flush()
        return material

    def add_movement(self, movement: StockMovement) -> StockMovement:
        self.db.add(movement)
        self.db.flush()
        return movement
