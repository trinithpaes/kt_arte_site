
from fastapi import APIRouter

router = APIRouter(
    prefix="/health",
    tags=["Health"]
)


@router.get("/")
def health_check():
    return {
        "status": "ok",
        "sistema": "KT.artes",
        "mensagem": "API funcionando corretamente"
    }
