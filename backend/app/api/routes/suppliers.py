import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.exceptions import NotFoundError
from app.database.connection import get_db
from app.models.supplier import Supplier
from app.schemas.catalog import SupplierCreate, SupplierResponse, SupplierUpdate

router = APIRouter(
    prefix="/suppliers",
    tags=["Fornecedores"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=list[SupplierResponse])
def list_suppliers(
    include_inactive: bool = Query(default=False),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    stmt = select(Supplier).order_by(Supplier.is_active.desc(), Supplier.name.asc())
    if not include_inactive:
        stmt = stmt.where(Supplier.is_active.is_(True))
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            Supplier.name.ilike(term)
            | Supplier.contact_name.ilike(term)
            | Supplier.phone.ilike(term)
            | Supplier.email.ilike(term)
        )
    return list(db.scalars(stmt).all())


@router.post("", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED)
def create_supplier(payload: SupplierCreate, db: Session = Depends(get_db)):
    supplier = Supplier(**payload.model_dump())
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.get("/{supplier_id}", response_model=SupplierResponse)
def get_supplier(supplier_id: uuid.UUID, db: Session = Depends(get_db)):
    supplier = db.get(Supplier, supplier_id)
    if not supplier:
        raise NotFoundError("Fornecedor não encontrado.")
    return supplier


@router.patch("/{supplier_id}", response_model=SupplierResponse)
def update_supplier(
    supplier_id: uuid.UUID, payload: SupplierUpdate, db: Session = Depends(get_db)
):
    supplier = db.get(Supplier, supplier_id)
    if not supplier:
        raise NotFoundError("Fornecedor não encontrado.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(supplier, field, value)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_supplier(supplier_id: uuid.UUID, db: Session = Depends(get_db)):
    supplier = db.get(Supplier, supplier_id)
    if not supplier:
        raise NotFoundError("Fornecedor não encontrado.")
    supplier.is_active = False
    db.commit()
