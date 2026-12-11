import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class StoreSettings(Base):
    __tablename__ = "store_settings"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    store_name: Mapped[str] = mapped_column(String(120), nullable=False, default="KT.artes")
    cnpj: Mapped[str] = mapped_column(String(30), nullable=False, default="", server_default="")
    tagline: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        default="Personalizados, serviços gráficos e produção sob encomenda",
    )
    whatsapp_number: Mapped[str] = mapped_column(String(30), nullable=False, default="")
    instagram_handle: Mapped[str] = mapped_column(String(80), nullable=False, default="@kt.artes")
    email: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    address: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    about_text: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        default="Criamos produtos personalizados e serviços gráficos com acabamento artesanal e atenção aos detalhes.",
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )
