from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.api.routes.health import router as health_router
from app.core.config import BACKEND_DIR, settings
from app.core.exceptions import register_exception_handlers
from app.database.connection import SessionLocal
from app.services.bootstrap_service import ensure_initial_data


@asynccontextmanager
async def lifespan(_: FastAPI):
    uploads_dir = BACKEND_DIR / "uploads" / "products"
    uploads_dir.mkdir(parents=True, exist_ok=True)
    with SessionLocal() as db:
        ensure_initial_data(db)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Sistema completo de gestão e loja virtual KT.artes",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)

uploads_root = BACKEND_DIR / "uploads"
uploads_root.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_root)), name="uploads")

app.include_router(health_router)
app.include_router(api_router)


@app.get("/", tags=["Home"])
def home():
    return {
        "mensagem": "Bem-vindo à API da KT.artes!",
        "status": "online",
        "versao": settings.APP_VERSION,
        "docs": "/docs",
    }
