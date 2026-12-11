import hashlib
import logging
import os
import time
import uuid
from io import BytesIO
from pathlib import Path

import httpx
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import BACKEND_DIR, settings
from app.core.exceptions import ValidationDomainError

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5MB
MAX_IMAGE_DIMENSION = 1400
UPLOAD_DIR = BACKEND_DIR / "uploads" / "products"


def _process_image_bytes(filename: str | None, content: bytes) -> tuple[bytes, str, str]:
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationDomainError(
            "Formato de imagem não suportado. Use PNG, JPG, JPEG, WEBP ou GIF."
        )
    if not content:
        raise ValidationDomainError("O arquivo enviado está vazio.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise ValidationDomainError("A imagem deve ter no máximo 5 MB.")

    try:
        with Image.open(BytesIO(content)) as img:
            img.load()
            img = ImageOps.exif_transpose(img)
            img.thumbnail((MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION))

            out = BytesIO()
            if ext == ".png" or img.mode in ("RGBA", "LA"):
                img.save(out, format="PNG", optimize=True)
                return out.getvalue(), ".png", "image/png"
            img.convert("RGB").save(out, format="WEBP", quality=86)
            return out.getvalue(), ".webp", "image/webp"
    except (UnidentifiedImageError, OSError):
        raise ValidationDomainError(
            "Arquivo inválido. Envie uma imagem real (PNG, JPG, WEBP ou GIF)."
        )


def sign_cloudinary_params(params: dict[str, str], api_secret: str) -> str:
    sorted_pairs = "&".join(f"{k}={v}" for k, v in sorted(params.items()) if v != "")
    return hashlib.sha1(f"{sorted_pairs}{api_secret}".encode("utf-8")).hexdigest()


def _upload_to_cloudinary(image_bytes: bytes, ext: str, mime_type: str) -> str:
    cloud_name = settings.CLOUDINARY_CLOUD_NAME.strip()
    api_key = settings.CLOUDINARY_API_KEY.strip()
    api_secret = settings.CLOUDINARY_API_SECRET.get_secret_value().strip()
    folder = settings.CLOUDINARY_FOLDER.strip() or "kt-artes/products"

    timestamp = str(int(time.time()))
    params_to_sign = {"folder": folder, "timestamp": timestamp}
    signature = sign_cloudinary_params(params_to_sign, api_secret)

    upload_url = f"https://api.cloudinary.com/v1_1/{cloud_name}/image/upload"
    filename = f"{uuid.uuid4().hex}{ext}"

    try:
        response = httpx.post(
            upload_url,
            data={
                "api_key": api_key,
                "timestamp": timestamp,
                "folder": folder,
                "signature": signature,
            },
            files={"file": (filename, image_bytes, mime_type)},
            timeout=30.0,
        )
    except httpx.HTTPError as exc:
        raise ValidationDomainError(
            f"Falha ao enviar imagem para o Cloudinary: {exc}"
        )

    if response.status_code >= 400:
        detail = ""
        try:
            payload = response.json()
            if isinstance(payload, dict):
                err = payload.get("error")
                if isinstance(err, dict):
                    detail = str(err.get("message", ""))[:200]
        except ValueError:
            pass
        logger.warning(
            "Cloudinary upload failed: status=%s cloud=%s detail=%s",
            response.status_code,
            cloud_name,
            detail or "unknown",
        )
        raise ValidationDomainError(
            "Erro ao salvar imagem no Cloudinary. Verifique as credenciais configuradas."
        )

    secure_url = response.json().get("secure_url")
    if not secure_url:
        raise ValidationDomainError("Resposta inesperada do Cloudinary ao enviar imagem.")
    return str(secure_url)


def save_product_image(filename: str | None, content: bytes) -> str:
    processed_bytes, ext, mime_type = _process_image_bytes(filename, content)

    if settings.cloudinary_enabled:
        return _upload_to_cloudinary(processed_bytes, ext, mime_type)

    if os.getenv("VERCEL"):
        raise ValidationDomainError(
            "Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET na Vercel para enviar fotos em produção."
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    local_name = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / local_name).write_bytes(processed_bytes)
    return f"/uploads/products/{local_name}"
