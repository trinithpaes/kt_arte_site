from pathlib import Path

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"
DEFAULT_DEV_SECRET = "kt-artes-dev-secret-key-change-in-production-2026"


class Settings(BaseSettings):
    APP_NAME: str = "KT.artes API"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    APP_TIMEZONE: str = "America/Sao_Paulo"

    # Em produção (Neon/Render/Supabase), pode-se informar apenas DATABASE_URL
    DATABASE_URL: SecretStr | None = None
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_NAME: str = "kt_artes_db"
    DB_USER: str = "postgres"
    DB_PASSWORD: SecretStr = SecretStr("")
    TEST_DB_NAME: str = "kt_artes_test_db"

    SECRET_KEY: SecretStr = SecretStr(DEFAULT_DEV_SECRET)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    CORS_ORIGIN_REGEX: str = ""

    ADMIN_NAME: str = "Administrador KT.artes"
    ADMIN_EMAIL: str = "admin@ktartes.com.br"
    ADMIN_PASSWORD: SecretStr = SecretStr("ktartes123")

    STORE_NAME: str = "KT.artes"
    STORE_CNPJ: str = "68.993.589/0001-00"
    STORE_WHATSAPP: str = "5511999999999"
    STORE_INSTAGRAM: str = "@kt.artes"
    STORE_EMAIL: str = "contato@ktartes.com.br"

    # Storage de imagens em nuvem (opcional em dev; recomendado em produção)
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: SecretStr = SecretStr("")
    CLOUDINARY_FOLDER: str = "kt-artes/products"

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        if self.APP_ENV.lower() == "production":
            secret = self.SECRET_KEY.get_secret_value()
            if secret == DEFAULT_DEV_SECRET or len(secret) < 32:
                raise ValueError(
                    "Em produção (APP_ENV=production), defina uma SECRET_KEY forte com pelo menos 32 caracteres."
                )
        return self

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def cloudinary_enabled(self) -> bool:
        return bool(
            self.CLOUDINARY_CLOUD_NAME.strip()
            and self.CLOUDINARY_API_KEY.strip()
            and self.CLOUDINARY_API_SECRET.get_secret_value().strip()
        )


settings = Settings()
