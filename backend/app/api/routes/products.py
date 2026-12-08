import uuid
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.config import BACKEND_DIR
from app.core.exceptions import ValidationDomainError
from app.database.connection import get_db
from app.schemas.catalog import ProductCreate, ProductResponse, ProductUpdate
from app.services.product_service import ProductService

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5MB
MAX_IMAGE_DIMENSION = 1400
UPLOAD_DIR = BACKEND_DIR / "uploads" / "products"

router = APIRouter(
    prefix="/products",
    tags=["Produtos"],
    dependencies=[Depends(get_current_admin)],
)


@router.get("", response_model=list[ProductResponse])
def list_products(
    include_inactive: bool = Query(default=False),
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return ProductService(db).list_products(
        include_inactive=include_inactive,
        search=search,
        category=category,
    )


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Session = Depends(get_db)):
    return ProductService(db).create_product(payload)


@router.post("/upload-image")
async def upload_product_image(file: UploadFile = File(...)):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationDomainError(
            "Formato de imagem não suportado. Use PNG, JPG, JPEG, WEBP ou GIF."
        )

    content = await file.read()
    if not content:
        raise ValidationDomainError("O arquivo enviado está vazio.")
    if len(content) > MAX_UPLOAD_BYTES:
        raise ValidationDomainError("A imagem deve ter no máximo 5 MB.")

    try:
        with Image.open(BytesIO(content)) as img:
            img.load()
            img = ImageOps.exif_transpose(img)
            img.thumbnail((MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION))

            UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
            if ext == ".png" or img.mode in ("RGBA", "LA"):
                filename = f"{uuid.uuid4().hex}.png"
                img.save(UPLOAD_DIR / filename, format="PNG", optimize=True)
            else:
                filename = f"{uuid.uuid4().hex}.webp"
                img.convert("RGB").save(UPLOAD_DIR / filename, format="WEBP", quality=86)
    except (UnidentifiedImageError, OSError):
        raise ValidationDomainError(
            "Arquivo inválido. Envie uma imagem real (PNG, JPG, WEBP ou GIF)."
        )

    return {"image_url": f"/uploads/products/{filename}"}


@router.get("/{product_id}", response_model=ProductResponse)
def get_product(product_id: uuid.UUID, db: Session = Depends(get_db)):
    return ProductService(db).get_product(product_id)


@router.patch("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: uuid.UUID, payload: ProductUpdate, db: Session = Depends(get_db)
):
    return ProductService(db).update_product(product_id, payload)


@router.delete("/{product_id}")
def delete_or_deactivate_product(product_id: uuid.UUID, db: Session = Depends(get_db)):
    return ProductService(db).deactivate_product(product_id)
