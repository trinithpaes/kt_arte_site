from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.connection import get_db
from app.schemas.operations import (
    CashMovementCreate,
    CashMovementResponse,
    CashRegisterCloseRequest,
    CashRegisterOpenRequest,
    CashRegisterResponse,
)
from app.services.operations_service import CashRegisterService

router = APIRouter(
    prefix="/cash-register",
    tags=["Controle de Caixa"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("/current", response_model=CashRegisterResponse | None)
def get_current_cash_register(db: Session = Depends(get_db)):
    service = CashRegisterService(db)
    register = service.get_open_register()
    if not register:
        return None
    return service.to_response(register)


@router.post("/open", response_model=CashRegisterResponse, status_code=status.HTTP_201_CREATED)
def open_cash_register(payload: CashRegisterOpenRequest, db: Session = Depends(get_db)):
    return CashRegisterService(db).open_register(payload)


@router.post(
    "/movements", response_model=CashMovementResponse, status_code=status.HTTP_201_CREATED
)
def add_cash_movement(payload: CashMovementCreate, db: Session = Depends(get_db)):
    return CashRegisterService(db).add_movement(payload)


@router.post("/close", response_model=CashRegisterResponse)
def close_cash_register(payload: CashRegisterCloseRequest, db: Session = Depends(get_db)):
    return CashRegisterService(db).close_register(payload)


@router.get("/history", response_model=list[CashRegisterResponse])
def list_cash_register_history(
    limit: int = Query(default=30, ge=1, le=200),
    db: Session = Depends(get_db),
):
    return CashRegisterService(db).list_history(limit=limit)
