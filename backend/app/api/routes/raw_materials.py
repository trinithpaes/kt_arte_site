import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.connection import get_db
from app.models.user import User
from app.schemas.raw_material import (
    RawMaterialCreate,
    RawMaterialResponse,
    RawMaterialUpdate,
    StockMovementCreate,
    StockMovementResponse,
)
from app.services.raw_material_service import RawMaterialService

router = APIRouter(
    prefix="/materials",
    tags=["Matérias-Primas e Estoque"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=list[RawMaterialResponse])
def list_materials(
    include_inactive: bool = Query(default=False),
    low_stock_only: bool = Query(default=False),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return RawMaterialService(db).list_materials(
        include_inactive=include_inactive,
        search=search,
        low_stock_only=low_stock_only,
    )


@router.post("", response_model=RawMaterialResponse, status_code=status.HTTP_201_CREATED)
def create_material(payload: RawMaterialCreate, db: Session = Depends(get_db)):
    return RawMaterialService(db).create_material(payload)


@router.get("/movements", response_model=list[StockMovementResponse])
def list_stock_movements(
    material_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return RawMaterialService(db).list_movements(material_id=material_id, limit=limit)


@router.get("/{material_id}", response_model=RawMaterialResponse)
def get_material(material_id: uuid.UUID, db: Session = Depends(get_db)):
    return RawMaterialService(db).get_material(material_id)


@router.patch("/{material_id}", response_model=RawMaterialResponse)
def update_material(
    material_id: uuid.UUID, payload: RawMaterialUpdate, db: Session = Depends(get_db)
):
    return RawMaterialService(db).update_material(material_id, payload)


@router.delete("/{material_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_material(material_id: uuid.UUID, db: Session = Depends(get_db)):
    RawMaterialService(db).deactivate_material(material_id)


@router.post(
    "/{material_id}/movements",
    response_model=StockMovementResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_stock_movement(
    material_id: uuid.UUID, payload: StockMovementCreate, db: Session = Depends(get_db)
):
    return RawMaterialService(db).register_movement(material_id, payload)
