import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_PRODUCT_GALLERY_IMAGES = 8
MAX_PRODUCT_VARIATION_GROUPS = 5
MAX_OPTIONS_PER_VARIATION = 20


class ProductVariationGroup(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=60)
    options: list[str] = Field(min_length=1, max_length=MAX_OPTIONS_PER_VARIATION)

    @field_validator("name")
    @classmethod
    def validate_group_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome da variação não pode ficar em branco.")
        return cleaned

    @field_validator("options")
    @classmethod
    def validate_options(cls, v: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for raw in v:
            opt = (raw or "").strip()
            if not opt:
                continue
            if len(opt) > 60:
                raise ValueError("Cada opção de variação pode ter no máximo 60 caracteres.")
            key = opt.lower()
            if key not in seen:
                seen.add(key)
                cleaned.append(opt)
        if not cleaned:
            raise ValueError("Informe pelo menos uma opção válida para a variação.")
        if len(cleaned) > MAX_OPTIONS_PER_VARIATION:
            raise ValueError(
                f"Cada variação pode ter no máximo {MAX_OPTIONS_PER_VARIATION} opções."
            )
        return cleaned


def _clean_variations(groups: list[ProductVariationGroup]) -> list[ProductVariationGroup]:
    if len(groups) > MAX_PRODUCT_VARIATION_GROUPS:
        raise ValueError(
            f"É permitido cadastrar no máximo {MAX_PRODUCT_VARIATION_GROUPS} grupos de variação por produto."
        )
    seen: set[str] = set()
    cleaned: list[ProductVariationGroup] = []
    for g in groups:
        key = g.name.lower()
        if key in seen:
            raise ValueError(f"Não repita o grupo de variação '{g.name}'.")
        seen.add(key)
        cleaned.append(g)
    return cleaned


def _clean_gallery_images(urls: list[str]) -> list[str]:
    cleaned: list[str] = []
    seen: set[str] = set()
    for raw in urls:
        url = (raw or "").strip()
        if not url:
            continue
        if len(url) > 500:
            raise ValueError("Cada URL de imagem pode ter no máximo 500 caracteres.")
        if url not in seen:
            seen.add(url)
            cleaned.append(url)
    if len(cleaned) > MAX_PRODUCT_GALLERY_IMAGES:
        raise ValueError(
            f"É permitido cadastrar no máximo {MAX_PRODUCT_GALLERY_IMAGES} fotos por produto."
        )
    return cleaned


class ProductMaterialInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    raw_material_id: uuid.UUID
    quantity: Decimal = Field(gt=0, max_digits=12, decimal_places=3)


class ProductMaterialResponse(BaseModel):
    id: uuid.UUID
    raw_material_id: uuid.UUID
    raw_material_name: str
    unit: str
    quantity: Decimal
    unit_cost: Decimal | None
    line_cost: Decimal
    missing_cost: bool


class ProductCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=160)
    category: str = Field(default="Personalizados", min_length=1, max_length=80)
    description: str | None = None
    price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    extra_cost: Decimal = Field(default=Decimal("0"), ge=0, max_digits=12, decimal_places=2)
    image_url: str | None = Field(default=None, max_length=500)
    gallery_images: list[str] | None = Field(default=None)
    variations: list[ProductVariationGroup] = Field(default_factory=list)
    variation_note: str | None = Field(default=None, max_length=255)
    is_customizable: bool = True
    production_days: int = Field(default=3, ge=0, le=365)
    min_order_quantity: int = Field(default=1, ge=1, le=100000)
    is_published: bool = True
    recipe_items: list[ProductMaterialInput] = Field(default_factory=list)

    @field_validator("name", "category")
    @classmethod
    def validate_not_blank(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Este campo não pode ficar em branco.")
        return cleaned

    @field_validator("gallery_images")
    @classmethod
    def validate_gallery(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        return _clean_gallery_images(v)

    @field_validator("variations")
    @classmethod
    def validate_variations(
        cls, v: list[ProductVariationGroup]
    ) -> list[ProductVariationGroup]:
        return _clean_variations(v)

    @field_validator("variation_note")
    @classmethod
    def clean_variation_note(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return v.strip() or None


class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    description: str | None = None
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    extra_cost: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    image_url: str | None = Field(default=None, max_length=500)
    gallery_images: list[str] | None = Field(default=None)
    variations: list[ProductVariationGroup] | None = Field(default=None)
    variation_note: str | None = Field(default=None, max_length=255)
    is_customizable: bool | None = None
    production_days: int | None = Field(default=None, ge=0, le=365)
    min_order_quantity: int | None = Field(default=None, ge=1, le=100000)
    is_published: bool | None = None
    is_active: bool | None = None
    recipe_items: list[ProductMaterialInput] | None = None

    @field_validator("name", "category")
    @classmethod
    def validate_not_blank(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Este campo não pode ficar em branco.")
        return cleaned

    @field_validator("gallery_images")
    @classmethod
    def validate_gallery(cls, v: list[str] | None) -> list[str] | None:
        if v is None:
            return None
        return _clean_gallery_images(v)

    @field_validator("variations")
    @classmethod
    def validate_variations(
        cls, v: list[ProductVariationGroup] | None
    ) -> list[ProductVariationGroup] | None:
        if v is None:
            return None
        return _clean_variations(v)

    @field_validator("variation_note")
    @classmethod
    def clean_variation_note(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return v.strip() or None


class PublicProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    category: str
    description: str | None
    price: Decimal
    image_url: str | None
    gallery_images: list[str] = Field(default_factory=list)
    variations: list[ProductVariationGroup] = Field(default_factory=list)
    variation_note: str | None = None
    is_customizable: bool
    production_days: int
    min_order_quantity: int = 1
    is_published: bool
    is_active: bool
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def ensure_gallery_fallback(self) -> "PublicProductResponse":
        if not self.gallery_images and self.image_url:
            self.gallery_images = [self.image_url]
        return self


class ProductResponse(PublicProductResponse):
    extra_cost: Decimal = Decimal("0.00")
    materials_cost: Decimal = Decimal("0.00")
    unit_cost: Decimal = Decimal("0.00")
    profit_amount: Decimal = Decimal("0.00")
    profit_margin_percent: Decimal | None = None
    has_incomplete_cost: bool = False
    missing_cost_materials: list[str] = Field(default_factory=list)
    recipe_items: list[ProductMaterialResponse] = Field(default_factory=list)
    has_sales: bool = False


class ProductCategoryDeleteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str = Field(min_length=1, max_length=80)
    replacement_category: str | None = Field(default=None, max_length=80)

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Informe a categoria que deseja excluir.")
        return cleaned

    @field_validator("replacement_category")
    @classmethod
    def validate_replacement(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class ProductCategoryRenameRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    old_category: str = Field(min_length=1, max_length=80)
    new_category: str = Field(min_length=1, max_length=80)

    @field_validator("old_category", "new_category")
    @classmethod
    def validate_not_blank(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome da categoria não pode ficar em branco.")
        return cleaned


class CustomerCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)
    document: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=255)
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome do cliente não pode ficar em branco.")
        return cleaned


class CustomerUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=150)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)
    document: str | None = Field(default=None, max_length=30)
    address: str | None = Field(default=None, max_length=255)
    notes: str | None = None
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome do cliente não pode ficar em branco.")
        return cleaned


class CustomerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    phone: str | None
    email: str | None
    document: str | None
    address: str | None
    notes: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class SupplierCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=150)
    contact_name: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)
    document: str | None = Field(default=None, max_length=30)
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome do fornecedor não pode ficar em branco.")
        return cleaned


class SupplierUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=150)
    contact_name: str | None = Field(default=None, max_length=120)
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=255)
    document: str | None = Field(default=None, max_length=30)
    notes: str | None = None
    is_active: bool | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("O nome do fornecedor não pode ficar em branco.")
        return cleaned


class SupplierResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    contact_name: str | None
    phone: str | None
    email: str | None
    document: str | None
    notes: str | None
    is_active: bool
    created_at: datetime
    updated_at: datetime
