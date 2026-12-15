import logging
import os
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

logger = logging.getLogger("kt_artes")
IS_VERCEL = bool(os.getenv("VERCEL"))
IS_PRODUCTION = settings.APP_ENV.lower() == "production"


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not IS_VERCEL:
        try:
            uploads_dir = BACKEND_DIR / "uploads" / "products"
            uploads_dir.mkdir(parents=True, exist_ok=True)
        except OSError as exc:
            logger.warning("Não foi possível criar diretório local de uploads: %s", exc)

    # Em produção na Vercel, vercel_build.py já executa migrações e ensure_initial_data no build
    if not (IS_VERCEL and IS_PRODUCTION):
        try:
            with SessionLocal() as db:
                ensure_initial_data(db)
        except Exception as exc:
            logger.warning("Bootstrap inicial ignorado neste startup: %s", exc)

    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Sistema completo de gestão e loja virtual KT.artes",
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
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

if not IS_VERCEL:
    try:
        uploads_root = BACKEND_DIR / "uploads"
        uploads_root.mkdir(parents=True, exist_ok=True)
        app.mount("/uploads", StaticFiles(directory=str(uploads_root)), name="uploads")
    except OSError as exc:
        logger.warning("StaticFiles /uploads desabilitado em filesystem read-only: %s", exc)

app.include_router(health_router)
app.include_router(api_router)


@app.get("/", tags=["Home"])
def home():
    payload = {
        "mensagem": "Bem-vindo à API da KT.artes!",
        "status": "online",
        "versao": settings.APP_VERSION,
    }
    if not IS_PRODUCTION:
        payload["docs"] = "/docs"
    return payload
