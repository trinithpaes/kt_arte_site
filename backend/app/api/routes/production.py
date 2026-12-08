import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.connection import get_db
from app.schemas.operations import (
    ApplyRecipeRequest,
    ProductionConsumeMaterialRequest,
    ProductionOrderCreate,
    ProductionOrderResponse,
    ProductionOrderUpdate,
    RecipePreviewResponse,
)
from app.services.operations_service import ProductionService

router = APIRouter(
    prefix="/production",
    tags=["Produção"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=list[ProductionOrderResponse])
def list_production_orders(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return ProductionService(db).list(status_filter=status_filter, search=search)


@router.post("", response_model=ProductionOrderResponse, status_code=status.HTTP_201_CREATED)
def create_production_order(payload: ProductionOrderCreate, db: Session = Depends(get_db)):
    return ProductionService(db).create(payload)


@router.get("/{order_id}", response_model=ProductionOrderResponse)
def get_production_order(order_id: uuid.UUID, db: Session = Depends(get_db)):
    return ProductionService(db).get(order_id)


@router.patch("/{order_id}", response_model=ProductionOrderResponse)
def update_production_order(
    order_id: uuid.UUID, payload: ProductionOrderUpdate, db: Session = Depends(get_db)
):
    return ProductionService(db).update(order_id, payload)


@router.post("/{order_id}/consume", response_model=ProductionOrderResponse)
def consume_material_in_production(
    order_id: uuid.UUID,
    payload: ProductionConsumeMaterialRequest,
    db: Session = Depends(get_db),
):
    return ProductionService(db).consume_material(order_id, payload)


@router.get("/{order_id}/recipe-preview", response_model=RecipePreviewResponse)
def preview_production_recipe(
    order_id: uuid.UUID,
    product_id: uuid.UUID | None = Query(default=None),
    quantity: Decimal = Query(default=Decimal("1"), gt=0),
    db: Session = Depends(get_db),
):
    return ProductionService(db).preview_recipe(
        order_id, product_id=product_id, quantity=quantity
    )


@router.post("/{order_id}/apply-recipe", response_model=ProductionOrderResponse)
def apply_production_recipe(
    order_id: uuid.UUID,
    payload: ApplyRecipeRequest,
    db: Session = Depends(get_db),
):
    return ProductionService(db).apply_recipe(order_id, payload)
