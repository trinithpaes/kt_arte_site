import uuid

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_admin
from app.database.connection import get_db
from app.schemas.catalog import (
    ProductCategoryDeleteRequest,
    ProductCategoryRenameRequest,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
)
from app.services.product_service import ProductService
from app.services.storage_service import save_product_image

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
    content = await file.read()
    image_url = save_product_image(file.filename, content)
    return {"image_url": image_url}


@router.post("/categories/delete")
def delete_product_category(
    payload: ProductCategoryDeleteRequest, db: Session = Depends(get_db)
):
    return ProductService(db).delete_category(
        payload.category, payload.replacement_category
    )


@router.post("/categories/rename")
def rename_product_category(
    payload: ProductCategoryRenameRequest, db: Session = Depends(get_db)
):
    return ProductService(db).rename_category(
        payload.old_category, payload.new_category
    )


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
