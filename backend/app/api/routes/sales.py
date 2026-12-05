import uuid

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.connection import get_db
from app.models.store_settings import StoreSettings
from app.schemas.operations import (
    SaleCreate,
    SalePaymentCreate,
    SaleResponse,
    SaleStatusUpdate,
)
from app.services.operations_service import SaleService
from app.services.pdf_service import generate_sale_receipt_pdf

router = APIRouter(
    prefix="/sales",
    tags=["Vendas"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=list[SaleResponse])
def list_sales(
    status_filter: str | None = Query(default=None, alias="status"),
    channel: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return SaleService(db).list(
        status_filter=status_filter, channel_filter=channel, search=search
    )


@router.post("", response_model=SaleResponse, status_code=status.HTTP_201_CREATED)
def create_sale(payload: SaleCreate, db: Session = Depends(get_db)):
    return SaleService(db).create(payload)


@router.get("/{sale_id}", response_model=SaleResponse)
def get_sale(sale_id: uuid.UUID, db: Session = Depends(get_db)):
    return SaleService(db).get(sale_id)


@router.get("/{sale_id}/pdf")
def download_sale_receipt_pdf(sale_id: uuid.UUID, db: Session = Depends(get_db)):
    sale = SaleService(db).get(sale_id)
    store = db.scalar(select(StoreSettings).limit(1))
    pdf_bytes = generate_sale_receipt_pdf(sale, store)
    filename = f"recibo-kt-artes-{sale.sale_number:04d}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.post("/{sale_id}/payments", response_model=SaleResponse)
def add_sale_payment(
    sale_id: uuid.UUID, payload: SalePaymentCreate, db: Session = Depends(get_db)
):
    return SaleService(db).add_payment(sale_id, payload)


@router.patch("/{sale_id}/status", response_model=SaleResponse)
def update_sale_status(
    sale_id: uuid.UUID, payload: SaleStatusUpdate, db: Session = Depends(get_db)
):
    return SaleService(db).update_status(sale_id, payload)
