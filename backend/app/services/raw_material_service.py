import uuid
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError, ValidationDomainError
from app.models.production_order import ProductionOrder
from app.models.raw_material import RawMaterial
from app.models.stock_movement import StockMovement
from app.models.supplier import Supplier
from app.repositories.raw_material_repository import (
    INFLOW_TYPES,
    OUTFLOW_TYPES,
    RawMaterialRepository,
)
from app.schemas.raw_material import (
    RawMaterialCreate,
    RawMaterialResponse,
    RawMaterialUpdate,
    StockMovementCreate,
    StockMovementResponse,
)


class RawMaterialService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = RawMaterialRepository(db)

    def _to_response(self, material: RawMaterial, current_stock: Decimal) -> RawMaterialResponse:
        return RawMaterialResponse(
            id=material.id,
            name=material.name,
            unit=material.unit,
            minimum_stock=material.minimum_stock,
            average_cost=material.average_cost,
            current_stock=current_stock,
            is_low_stock=material.is_active and current_stock <= material.minimum_stock,
            is_active=material.is_active,
            created_at=material.created_at,
            updated_at=material.updated_at,
        )

    def list_materials(
        self,
        *,
        include_inactive: bool = False,
        search: str | None = None,
        low_stock_only: bool = False,
    ) -> list[RawMaterialResponse]:
        materials = self.repo.list(include_inactive=include_inactive, search=search)
        stock_map = self.repo.get_stock_map([m.id for m in materials])
        results = [
            self._to_response(m, stock_map.get(m.id, Decimal("0"))) for m in materials
        ]
        if low_stock_only:
            results = [r for r in results if r.is_low_stock]
        return results

    def get_material(self, material_id: uuid.UUID) -> RawMaterialResponse:
        material = self.repo.get_by_id(material_id)
        if not material:
            raise NotFoundError("Matéria-prima não encontrada.")
        current_stock = self.repo.get_current_stock(material.id)
        return self._to_response(material, current_stock)

    def create_material(self, payload: RawMaterialCreate) -> RawMaterialResponse:
        if self.repo.get_active_by_name(payload.name):
            raise ConflictError(
                f"Já existe uma matéria-prima ativa com o nome '{payload.name}'."
            )

        material = RawMaterial(
            name=payload.name,
            unit=payload.unit,
            minimum_stock=payload.minimum_stock,
            average_cost=payload.average_cost,
            is_active=True,
        )
        self.repo.add(material)

        if payload.initial_stock > 0:
            self.repo.add_movement(
                StockMovement(
                    raw_material_id=material.id,
                    movement_type="entry",
                    quantity=payload.initial_stock,
                    unit_cost=payload.average_cost,
                    notes="Saldo inicial no cadastro",
                )
            )

        self.db.commit()
        self.db.refresh(material)
        return self._to_response(material, payload.initial_stock)

    def update_material(
        self, material_id: uuid.UUID, payload: RawMaterialUpdate
    ) -> RawMaterialResponse:
        material = self.repo.get_by_id(material_id)
        if not material:
            raise NotFoundError("Matéria-prima não encontrada.")

        updates = payload.model_dump(exclude_unset=True)
        target_name = updates.get("name", material.name)
        target_active = updates.get("is_active", material.is_active)

        if target_active and self.repo.get_active_by_name(target_name, exclude_id=material.id):
            raise ConflictError(
                f"Já existe outra matéria-prima ativa com o nome '{target_name}'."
            )

        for field, value in updates.items():
            setattr(material, field, value)

        self.db.commit()
        self.db.refresh(material)
        current_stock = self.repo.get_current_stock(material.id)
        return self._to_response(material, current_stock)

    def deactivate_material(self, material_id: uuid.UUID) -> None:
        material = self.repo.get_by_id(material_id)
        if not material:
            raise NotFoundError("Matéria-prima não encontrada.")

        material.is_active = False
        self.db.commit()

    def register_movement(
        self,
        material_id: uuid.UUID,
        payload: StockMovementCreate,
        *,
        commit: bool = True,
    ) -> StockMovementResponse:
        material = self.repo.get_by_id(material_id)
        if not material:
            raise NotFoundError("Matéria-prima não encontrada.")
        if not material.is_active:
            raise ValidationDomainError(
                "Não é possível movimentar uma matéria-prima desativada."
            )

        current_stock = self.repo.get_current_stock(material.id)

        if payload.movement_type in OUTFLOW_TYPES and payload.quantity > current_stock:
            raise ValidationDomainError(
                f"Estoque insuficiente para '{material.name}'. "
                f"Saldo atual: {current_stock} {material.unit}."
            )

        if payload.supplier_id is not None and not self.db.get(Supplier, payload.supplier_id):
            raise NotFoundError("Fornecedor informado não encontrado.")
        if payload.production_order_id is not None and not self.db.get(
            ProductionOrder, payload.production_order_id
        ):
            raise NotFoundError("Ordem de produção informada não encontrada.")

        # Atualiza custo médio ponderado nas entradas com custo informado
        if payload.movement_type in INFLOW_TYPES and payload.unit_cost is not None:
            previous_cost = material.average_cost or Decimal("0")
            new_total_qty = current_stock + payload.quantity
            if new_total_qty > 0:
                weighted = (
                    (current_stock * previous_cost) + (payload.quantity * payload.unit_cost)
                ) / new_total_qty
                material.average_cost = weighted.quantize(Decimal("0.0001"))

        movement = StockMovement(
            raw_material_id=material.id,
            movement_type=payload.movement_type,
            quantity=payload.quantity,
            unit_cost=payload.unit_cost,
            supplier_id=payload.supplier_id,
            production_order_id=payload.production_order_id,
            notes=payload.notes,
        )
        self.repo.add_movement(movement)

        if commit:
            self.db.commit()
            self.db.refresh(movement)

        supplier = (
            self.db.get(Supplier, movement.supplier_id) if movement.supplier_id else None
        )
        return StockMovementResponse(
            id=movement.id,
            raw_material_id=movement.raw_material_id,
            raw_material_name=material.name,
            raw_material_unit=material.unit,
            movement_type=movement.movement_type,
            quantity=movement.quantity,
            unit_cost=movement.unit_cost,
            supplier_id=movement.supplier_id,
            supplier_name=supplier.name if supplier else None,
            production_order_id=movement.production_order_id,
            notes=movement.notes,
            created_at=movement.created_at,
        )

    def list_movements(
        self,
        *,
        material_id: uuid.UUID | None = None,
        limit: int = 100,
    ) -> list[StockMovementResponse]:
        stmt = (
            select(StockMovement, RawMaterial.name, RawMaterial.unit, Supplier.name)
            .join(RawMaterial, StockMovement.raw_material_id == RawMaterial.id)
            .outerjoin(Supplier, StockMovement.supplier_id == Supplier.id)
            .order_by(StockMovement.created_at.desc())
            .limit(limit)
        )
        if material_id is not None:
            stmt = stmt.where(StockMovement.raw_material_id == material_id)

        rows = self.db.execute(stmt).all()
        return [
            StockMovementResponse(
                id=mov.id,
                raw_material_id=mov.raw_material_id,
                raw_material_name=mat_name,
                raw_material_unit=mat_unit,
                movement_type=mov.movement_type,
                quantity=mov.quantity,
                unit_cost=mov.unit_cost,
                supplier_id=mov.supplier_id,
                supplier_name=sup_name,
                production_order_id=mov.production_order_id,
                notes=mov.notes,
                created_at=mov.created_at,
            )
            for mov, mat_name, mat_unit, sup_name in rows
        ]
