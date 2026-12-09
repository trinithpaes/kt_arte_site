from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.connection import get_db

router = APIRouter(prefix="/health", tags=["Health"])


@router.get("")
@router.get("/")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Banco de dados indisponível",
        )
    return {
        "status": "ok",
        "sistema": "KT.artes",
        "mensagem": "API funcionando corretamente",
        "database": "connected",
    }
