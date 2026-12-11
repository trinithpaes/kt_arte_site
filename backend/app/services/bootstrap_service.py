import os

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models.store_settings import StoreSettings
from app.models.user import User


def _has_angle_brackets(value: str | None) -> bool:
    if not value:
        return False
    s = value.strip()
    return s.startswith("<") and s.endswith(">")


def ensure_initial_data(db: Session) -> None:
    sync_admin = os.getenv("SYNC_ADMIN_FROM_ENV", "").strip().lower() == "true"

    existing_admin = db.scalar(select(User).limit(1))
    if not existing_admin:
        db.add(
            User(
                name=settings.ADMIN_NAME,
                email=settings.ADMIN_EMAIL.strip().lower(),
                password_hash=hash_password(settings.ADMIN_PASSWORD.get_secret_value()),
                is_active=True,
            )
        )
    elif sync_admin or _has_angle_brackets(existing_admin.email):
        existing_admin.email = settings.ADMIN_EMAIL.strip().lower()
        existing_admin.password_hash = hash_password(
            settings.ADMIN_PASSWORD.get_secret_value()
        )
        existing_admin.is_active = True

    existing_store = db.scalar(select(StoreSettings).limit(1))
    if not existing_store:
        db.add(
            StoreSettings(
                store_name=settings.STORE_NAME,
                cnpj=settings.STORE_CNPJ,
                tagline="Personalizados, serviços gráficos e produção sob encomenda",
                whatsapp_number=settings.STORE_WHATSAPP,
                instagram_handle=settings.STORE_INSTAGRAM,
                email=settings.STORE_EMAIL,
                address="",
                about_text=(
                    "Na KT.artes transformamos suas ideias em produtos personalizados "
                    "e materiais gráficos com acabamento artesanal e atendimento próximo."
                ),
            )
        )
    else:
        if not (existing_store.cnpj or "").strip() and settings.STORE_CNPJ.strip():
            existing_store.cnpj = settings.STORE_CNPJ.strip()
        if _has_angle_brackets(existing_store.whatsapp_number):
            existing_store.whatsapp_number = settings.STORE_WHATSAPP.strip("<> ")
        if _has_angle_brackets(existing_store.email):
            existing_store.email = settings.STORE_EMAIL.strip("<> ")

    db.commit()
