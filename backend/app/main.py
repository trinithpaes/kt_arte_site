
from fastapi import FastAPI

from app.api.routes.health import router as health_router

app = FastAPI(
    title="KT.artes API",
    description="Sistema de gestão e loja virtual KT.artes",
    version="1.0.0"
)

app.include_router(health_router)


@app.get("/", tags=["Home"])
def home():
    return {
        "mensagem": "Bem-vindo à API da KT.artes!",
        "status": "online",
        "versao": "1.0.0"
    }
