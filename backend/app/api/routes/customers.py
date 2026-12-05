import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.exceptions import NotFoundError
from app.database.connection import get_db
from app.models.customer import Customer
from app.schemas.catalog import CustomerCreate, CustomerResponse, CustomerUpdate

router = APIRouter(
    prefix="/customers",
    tags=["Clientes"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=list[CustomerResponse])
def list_customers(
    include_inactive: bool = Query(default=False),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    stmt = select(Customer).order_by(Customer.is_active.desc(), Customer.name.asc())
    if not include_inactive:
        stmt = stmt.where(Customer.is_active.is_(True))
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            Customer.name.ilike(term)
            | Customer.phone.ilike(term)
            | Customer.email.ilike(term)
            | Customer.document.ilike(term)
        )
    return list(db.scalars(stmt).all())


@router.post("", response_model=CustomerResponse, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
    customer = Customer(**payload.model_dump())
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


@router.get("/{customer_id}", response_model=CustomerResponse)
def get_customer(customer_id: uuid.UUID, db: Session = Depends(get_db)):
    customer = db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Cliente não encontrado.")
    return customer


@router.patch("/{customer_id}", response_model=CustomerResponse)
def update_customer(
    customer_id: uuid.UUID, payload: CustomerUpdate, db: Session = Depends(get_db)
):
    customer = db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Cliente não encontrado.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(customer, field, value)
    db.commit()
    db.refresh(customer)
    return customer


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_customer(customer_id: uuid.UUID, db: Session = Depends(get_db)):
    customer = db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Cliente não encontrado.")
    customer.is_active = False
    db.commit()
