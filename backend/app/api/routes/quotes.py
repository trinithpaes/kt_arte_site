import uuid

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.connection import get_db
from app.models.store_settings import StoreSettings
from app.schemas.operations import (
    QuoteConvertRequest,
    QuoteCreate,
    QuoteResponse,
    QuoteUpdate,
    SaleResponse,
)
from app.services.operations_service import QuoteService
from app.services.pdf_service import generate_quote_pdf

router = APIRouter(
    prefix="/quotes",
    tags=["Orçamentos"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=list[QuoteResponse])
def list_quotes(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return QuoteService(db).list(status_filter=status_filter, search=search)


@router.post("", response_model=QuoteResponse, status_code=status.HTTP_201_CREATED)
def create_quote(payload: QuoteCreate, db: Session = Depends(get_db)):
    return QuoteService(db).create(payload)


@router.get("/{quote_id}", response_model=QuoteResponse)
def get_quote(quote_id: uuid.UUID, db: Session = Depends(get_db)):
    return QuoteService(db).get(quote_id)


@router.patch("/{quote_id}", response_model=QuoteResponse)
def update_quote(quote_id: uuid.UUID, payload: QuoteUpdate, db: Session = Depends(get_db)):
    return QuoteService(db).update(quote_id, payload)


@router.delete("/{quote_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_quote(quote_id: uuid.UUID, db: Session = Depends(get_db)):
    QuoteService(db).delete(quote_id)


@router.get("/{quote_id}/pdf")
def download_quote_pdf(quote_id: uuid.UUID, db: Session = Depends(get_db)):
    quote = QuoteService(db).get(quote_id)
    store = db.scalar(select(StoreSettings).limit(1))
    pdf_bytes = generate_quote_pdf(quote, store)
    filename = f"orcamento-kt-artes-{quote.quote_number:04d}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.post("/{quote_id}/convert-to-sale", response_model=SaleResponse)
def convert_quote_to_sale(
    quote_id: uuid.UUID, payload: QuoteConvertRequest, db: Session = Depends(get_db)
):
    return QuoteService(db).convert_to_sale(quote_id, payload)
