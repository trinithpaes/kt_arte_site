import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.connection import get_db
from app.models.product import Product
from app.models.production_order import ProductionOrder
from app.models.store_settings import StoreSettings
from app.models.user import User
from app.schemas.auth import StoreSettingsResponse, StoreSettingsUpdate
from app.schemas.catalog import PublicProductResponse
from app.schemas.operations import PublicOrderTrackingResponse
from app.services.bootstrap_service import ensure_initial_data

router = APIRouter(tags=["Loja Pública e Configurações"])


@router.get("/store/info", response_model=StoreSettingsResponse)
def get_store_info(db: Session = Depends(get_db)):
    store = db.scalar(select(StoreSettings).limit(1))
    if not store:
        ensure_initial_data(db)
        store = db.scalar(select(StoreSettings).limit(1))
    return store


@router.get("/store/products", response_model=list[PublicProductResponse])
def list_public_products(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Product)
        .where(Product.is_active.is_(True), Product.is_published.is_(True))
        .order_by(Product.category.asc(), Product.name.asc())
    )
    if category:
        stmt = stmt.where(Product.category == category)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            Product.name.ilike(term)
            | Product.description.ilike(term)
            | Product.category.ilike(term)
        )
    return list(db.scalars(stmt).all())


@router.get("/store/products/{product_id}", response_model=PublicProductResponse)
def get_public_product(
    product_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    product = db.scalar(
        select(Product).where(
            Product.id == product_id,
            Product.is_active.is_(True),
            Product.is_published.is_(True),
        )
    )
    if not product:
        raise HTTPException(status_code=404, detail="Produto não encontrado ou indisponível.")
    return product


@router.get("/store/categories", response_model=list[str])
def list_public_categories(db: Session = Depends(get_db)):
    stmt = (
        select(Product.category)
        .distinct()
        .where(Product.is_active.is_(True), Product.is_published.is_(True))
        .order_by(Product.category.asc())
    )
    return [cat for cat in db.scalars(stmt).all() if cat]


def _mask_customer_name(full_name: str) -> str:
    parts = [p for p in (full_name or "").strip().split() if p]
    if not parts:
        return "Cliente"
    if len(parts) == 1:
        return parts[0]
    return f"{parts[0]} {parts[-1][0].upper()}."


@router.get("/store/track/{tracking_code}", response_model=PublicOrderTrackingResponse)
def track_order_public(
    tracking_code: str,
    db: Session = Depends(get_db),
):
    normalized = tracking_code.strip().upper()
    if not normalized:
        raise HTTPException(
            status_code=404,
            detail="Informe um código de acompanhamento válido (ex.: KT-A1B2C3).",
        )
    order = db.scalar(
        select(ProductionOrder).where(ProductionOrder.tracking_code == normalized)
    )
    if not order:
        raise HTTPException(
            status_code=404,
            detail="Pedido não encontrado. Confira o código informado (ex.: KT-A1B2C3).",
        )
    store = db.scalar(select(StoreSettings).limit(1))
    return PublicOrderTrackingResponse(
        tracking_code=order.tracking_code,
        order_number=order.order_number,
        customer_name=_mask_customer_name(order.customer_name),
        title=order.title,
        status=order.status,
        due_date=order.due_date,
        created_at=order.created_at,
        updated_at=order.updated_at,
        store_name=store.store_name if store else "KT.artes",
        store_whatsapp=store.whatsapp_number if store else "",
    )


@router.put("/settings", response_model=StoreSettingsResponse)
def update_store_settings(
    payload: StoreSettingsUpdate,
    _: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    store = db.scalar(select(StoreSettings).limit(1))
    if not store:
        store = StoreSettings(**payload.model_dump())
        db.add(store)
    else:
        for field, value in payload.model_dump().items():
            setattr(store, field, value)
    db.commit()
    db.refresh(store)
    return store
