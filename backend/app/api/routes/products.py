import uuid
from io import BytesIO
from pathlib import Path

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.core.config import BACKEND_DIR
from app.core.exceptions import NotFoundError, ValidationDomainError
from app.database.connection import get_db
from app.models.product import Product
from app.models.sale import SaleItem
from app.schemas.catalog import ProductCreate, ProductResponse, ProductUpdate

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5MB
MAX_IMAGE_DIMENSION = 1400
UPLOAD_DIR = BACKEND_DIR / "uploads" / "products"

router = APIRouter(
    prefix="/products",
    tags=["Produtos"],
    dependencies=[Depends(get_current_admin)],
)


def _sales_count_map(db: Session, product_ids: list[uuid.UUID]) -> set[uuid.UUID]:
    if not product_ids:
        return set()
    rows = db.scalars(
        select(SaleItem.product_id)
        .where(SaleItem.product_id.in_(product_ids))
        .distinct()
    ).all()
    return {pid for pid in rows if pid is not None}


def _serialize_product(product: Product, has_sales: bool) -> ProductResponse:
    data = ProductResponse.model_validate(product)
    data.has_sales = has_sales
    return data


@router.get("", response_model=list[ProductResponse])
def list_products(
    include_inactive: bool = Query(default=False),
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    stmt = select(Product).order_by(Product.is_active.desc(), Product.created_at.desc())
    if not include_inactive:
        stmt = stmt.where(Product.is_active.is_(True))
    if category:
        stmt = stmt.where(Product.category == category)
    if search:
        term = f"%{search.strip()}%"
        stmt = stmt.where(
            Product.name.ilike(term)
            | Product.category.ilike(term)
            | Product.description.ilike(term)
        )
    products = list(db.scalars(stmt).all())
    sold_ids = _sales_count_map(db, [p.id for p in products])
    return [_serialize_product(p, p.id in sold_ids) for p in products]


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Session = Depends(get_db)):
    product = Product(**payload.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return _serialize_product(product, False)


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
    product = db.get(Product, product_id)
    if not product:
        raise NotFoundError("Produto não encontrado.")
    has_sales = (
        db.scalar(select(func.count(SaleItem.id)).where(SaleItem.product_id == product.id)) or 0
    ) > 0
    return _serialize_product(product, has_sales)


@router.patch("/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: uuid.UUID, payload: ProductUpdate, db: Session = Depends(get_db)
):
    product = db.get(Product, product_id)
    if not product:
        raise NotFoundError("Produto não encontrado.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(product, field, value)

    if not product.is_active:
        product.is_published = False

    db.commit()
    db.refresh(product)
    has_sales = (
        db.scalar(select(func.count(SaleItem.id)).where(SaleItem.product_id == product.id)) or 0
    ) > 0
    return _serialize_product(product, has_sales)


@router.delete("/{product_id}")
def delete_or_deactivate_product(product_id: uuid.UUID, db: Session = Depends(get_db)):
    product = db.get(Product, product_id)
    if not product:
        raise NotFoundError("Produto não encontrado.")

    sales_count = (
        db.scalar(select(func.count(SaleItem.id)).where(SaleItem.product_id == product.id)) or 0
    )
    if sales_count > 0:
        product.is_active = False
        product.is_published = False
        db.commit()
        return {
            "action": "deactivated",
            "message": "Produto possui histórico de vendas e foi desativado (sem exclusão física).",
        }

    product.is_active = False
    product.is_published = False
    db.commit()
    return {
        "action": "deactivated",
        "message": "Produto desativado e removido da loja virtual.",
    }
