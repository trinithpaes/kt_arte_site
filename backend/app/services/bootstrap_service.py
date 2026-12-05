from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.models.store_settings import StoreSettings
from app.models.user import User


def ensure_initial_data(db: Session) -> None:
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

    existing_store = db.scalar(select(StoreSettings).limit(1))
    if not existing_store:
        db.add(
            StoreSettings(
                store_name=settings.STORE_NAME,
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

    db.commit()
