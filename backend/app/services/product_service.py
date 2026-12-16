from __future__ import annotations

import uuid
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import NotFoundError, ValidationDomainError
from app.models.product import Product, ProductMaterial
from app.models.raw_material import RawMaterial
from app.models.sale import SaleItem
from app.schemas.catalog import (
    ProductCreate,
    ProductMaterialInput,
    ProductMaterialResponse,
    ProductResponse,
    ProductUpdate,
)


class ProductService:
    def __init__(self, db: Session):
        self.db = db

    def _sales_set(self, product_ids: list[uuid.UUID]) -> set[uuid.UUID]:
        if not product_ids:
            return set()
        rows = self.db.scalars(
            select(SaleItem.product_id)
            .where(SaleItem.product_id.in_(product_ids))
            .distinct()
        ).all()
        return {pid for pid in rows if pid is not None}

    def _materials_map(self, products: list[Product]) -> dict[uuid.UUID, RawMaterial]:
        mat_ids = {
            item.raw_material_id
            for product in products
            for item in product.recipe_items
        }
        if not mat_ids:
            return {}
        materials = self.db.scalars(
            select(RawMaterial).where(RawMaterial.id.in_(mat_ids))
        ).all()
        return {m.id: m for m in materials}

    def calculate_product_cost_summary(
        self, product: Product, materials_map: dict[uuid.UUID, RawMaterial]
    ) -> dict:
        recipe_responses: list[ProductMaterialResponse] = []
        materials_cost = Decimal("0.00")
        missing_cost_materials: list[str] = []

        for item in product.recipe_items:
            mat = materials_map.get(item.raw_material_id)
            if not mat:
                continue
            unit_cost = mat.average_cost
            if unit_cost is None:
                line_cost = Decimal("0.00")
                missing_cost = True
                missing_cost_materials.append(mat.name)
            else:
                line_cost = (item.quantity * unit_cost).quantize(Decimal("0.01"))
                missing_cost = False
            materials_cost += line_cost
            recipe_responses.append(
                ProductMaterialResponse(
                    id=item.id,
                    raw_material_id=mat.id,
                    raw_material_name=mat.name,
                    unit=mat.unit,
                    quantity=item.quantity,
                    unit_cost=unit_cost,
                    line_cost=line_cost,
                    missing_cost=missing_cost,
                )
            )

        extra_cost = (product.extra_cost or Decimal("0.00")).quantize(Decimal("0.01"))
        unit_cost = (materials_cost + extra_cost).quantize(Decimal("0.01"))
        profit_amount = (product.price - unit_cost).quantize(Decimal("0.01"))

        if product.price > 0:
            profit_margin_percent: Decimal | None = (
                (profit_amount / product.price) * Decimal("100")
            ).quantize(Decimal("0.1"))
        else:
            profit_margin_percent = None

        return {
            "extra_cost": extra_cost,
            "materials_cost": materials_cost.quantize(Decimal("0.01")),
            "unit_cost": unit_cost,
            "profit_amount": profit_amount,
            "profit_margin_percent": profit_margin_percent,
            "has_incomplete_cost": len(missing_cost_materials) > 0,
            "missing_cost_materials": missing_cost_materials,
            "recipe_items": recipe_responses,
        }

    @staticmethod
    def _resolve_images(
        *,
        image_url: str | None,
        gallery_images: list[str] | None,
    ) -> tuple[str | None, list[str]]:
        clean_cover = (image_url or "").strip() or None
        if gallery_images is not None:
            clean_gallery = [u.strip() for u in gallery_images if u and u.strip()]
            if clean_gallery:
                return clean_gallery[0], clean_gallery
            if clean_cover:
                return clean_cover, [clean_cover]
            return None, []
        if clean_cover:
            return clean_cover, [clean_cover]
        return None, []

    def _serialize(
        self,
        product: Product,
        *,
        has_sales: bool,
        materials_map: dict[uuid.UUID, RawMaterial],
    ) -> ProductResponse:
        summary = self.calculate_product_cost_summary(product, materials_map)
        gallery = list(product.gallery_images or [])
        if not gallery and product.image_url:
            gallery = [product.image_url]
        return ProductResponse(
            id=product.id,
            name=product.name,
            category=product.category,
            description=product.description,
            price=product.price,
            image_url=product.image_url or (gallery[0] if gallery else None),
            gallery_images=gallery,
            variations=list(product.variations or []),
            variation_note=product.variation_note,
            is_customizable=product.is_customizable,
            production_days=product.production_days,
            min_order_quantity=product.min_order_quantity,
            is_published=product.is_published,
            is_active=product.is_active,
            created_at=product.created_at,
            updated_at=product.updated_at,
            has_sales=has_sales,
            **summary,
        )

    def _validate_recipe_inputs(
        self, recipe_items: list[ProductMaterialInput]
    ) -> list[ProductMaterialInput]:
        seen: set[uuid.UUID] = set()
        for item in recipe_items:
            if item.raw_material_id in seen:
                raise ValidationDomainError(
                    "Não repita a mesma matéria-prima na ficha técnica; some a quantidade na mesma linha."
                )
            seen.add(item.raw_material_id)

        if not seen:
            return []

        found = list(
            self.db.scalars(select(RawMaterial).where(RawMaterial.id.in_(seen))).all()
        )
        found_map = {m.id: m for m in found}
        for mat_id in seen:
            mat = found_map.get(mat_id)
            if not mat:
                raise NotFoundError("Uma das matérias-primas informadas não foi encontrada.")
            if not mat.is_active:
                raise ValidationDomainError(
                    f"A matéria-prima '{mat.name}' está desativada e não pode ser vinculada."
                )
        return recipe_items

    def _get_model(self, product_id: uuid.UUID) -> Product:
        stmt = (
            select(Product)
            .options(selectinload(Product.recipe_items))
            .where(Product.id == product_id)
            .execution_options(populate_existing=True)
        )
        product = self.db.scalar(stmt)
        if not product:
            raise NotFoundError("Produto não encontrado.")
        return product

    def list_products(
        self,
        *,
        include_inactive: bool = False,
        search: str | None = None,
        category: str | None = None,
    ) -> list[ProductResponse]:
        stmt = (
            select(Product)
            .options(selectinload(Product.recipe_items))
            .order_by(Product.is_active.desc(), Product.created_at.desc())
        )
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
        products = list(self.db.scalars(stmt).all())
        sold_ids = self._sales_set([p.id for p in products])
        materials_map = self._materials_map(products)
        return [
            self._serialize(p, has_sales=p.id in sold_ids, materials_map=materials_map)
            for p in products
        ]

    def get_product(self, product_id: uuid.UUID) -> ProductResponse:
        product = self._get_model(product_id)
        has_sales = (
            self.db.scalar(
                select(func.count(SaleItem.id)).where(SaleItem.product_id == product.id)
            )
            or 0
        ) > 0
        materials_map = self._materials_map([product])
        return self._serialize(product, has_sales=has_sales, materials_map=materials_map)

    def create_product(self, payload: ProductCreate) -> ProductResponse:
        validated_recipe = self._validate_recipe_inputs(payload.recipe_items)
        data = payload.model_dump(exclude={"recipe_items"})
        cover_url, gallery = self._resolve_images(
            image_url=data.get("image_url"),
            gallery_images=data.get("gallery_images"),
        )
        data["image_url"] = cover_url
        data["gallery_images"] = gallery
        product = Product(**data)
        for item in validated_recipe:
            product.recipe_items.append(
                ProductMaterial(
                    raw_material_id=item.raw_material_id,
                    quantity=item.quantity,
                )
            )
        self.db.add(product)
        self.db.commit()
        return self.get_product(product.id)

    def update_product(
        self, product_id: uuid.UUID, payload: ProductUpdate
    ) -> ProductResponse:
        product = self._get_model(product_id)
        updates = payload.model_dump(exclude_unset=True)
        if "min_order_quantity" in updates and updates["min_order_quantity"] is None:
            updates.pop("min_order_quantity", None)
        recipe_input = payload.recipe_items if "recipe_items" in updates else None
        updates.pop("recipe_items", None)

        has_gallery_update = "gallery_images" in updates
        has_cover_update = "image_url" in updates
        if has_gallery_update or has_cover_update:
            next_gallery = updates.pop("gallery_images", None) if has_gallery_update else None
            next_cover = updates.pop("image_url", None) if has_cover_update else None
            if has_gallery_update:
                cover_url, gallery = self._resolve_images(
                    image_url=next_cover if has_cover_update else None,
                    gallery_images=next_gallery,
                )
            else:
                cover_url, gallery = self._resolve_images(
                    image_url=next_cover,
                    gallery_images=None,
                )
            product.image_url = cover_url
            product.gallery_images = gallery

        for field, value in updates.items():
            setattr(product, field, value)

        if not product.is_active:
            product.is_published = False

        if recipe_input is not None:
            validated_recipe = self._validate_recipe_inputs(recipe_input)
            product.recipe_items.clear()
            self.db.flush()
            for item in validated_recipe:
                product.recipe_items.append(
                    ProductMaterial(
                        raw_material_id=item.raw_material_id,
                        quantity=item.quantity,
                    )
                )

        self.db.commit()
        return self.get_product(product.id)

    def deactivate_product(self, product_id: uuid.UUID) -> dict:
        product = self._get_model(product_id)
        sales_count = (
            self.db.scalar(
                select(func.count(SaleItem.id)).where(SaleItem.product_id == product.id)
            )
            or 0
        )
        product.is_active = False
        product.is_published = False
        self.db.commit()
        if sales_count > 0:
            return {
                "action": "deactivated",
                "message": "Produto possui histórico de vendas e foi desativado (sem exclusão física).",
            }
        return {
            "action": "deactivated",
            "message": "Produto desativado e removido da loja virtual.",
        }

    def get_unit_cost_map(self, product_ids: list[uuid.UUID]) -> dict[uuid.UUID, Decimal]:
        if not product_ids:
            return {}
        products = list(
            self.db.scalars(
                select(Product)
                .options(selectinload(Product.recipe_items))
                .where(Product.id.in_(product_ids))
            ).all()
        )
        materials_map = self._materials_map(products)
        return {
            p.id: self.calculate_product_cost_summary(p, materials_map)["unit_cost"]
            for p in products
        }

    def delete_category(
        self, category: str, replacement_category: str | None = None
    ) -> dict:
        target = category.strip()
        replacement = replacement_category.strip() if replacement_category else None

        matching = list(
            self.db.scalars(
                select(Product).where(
                    func.lower(func.trim(Product.category)) == target.lower()
                )
            ).all()
        )

        if matching:
            if not replacement or replacement.lower() == target.lower():
                raise ValidationDomainError(
                    f"Existem {len(matching)} produto(s) vinculados à categoria '{target}'. "
                    "Informe uma categoria substituta diferente para movê-los."
                )
            for prod in matching:
                prod.category = replacement
            self.db.commit()

        return {
            "deleted_category": target,
            "reassigned_count": len(matching),
            "replacement_category": replacement,
        }

    def rename_category(self, old_category: str, new_category: str) -> dict:
        old = old_category.strip()
        new = new_category.strip()
        if old == new:
            raise ValidationDomainError(
                "Informe um novo nome diferente para a categoria."
            )

        matching = list(
            self.db.scalars(
                select(Product).where(
                    func.lower(func.trim(Product.category)) == old.lower()
                )
            ).all()
        )

        if matching:
            for prod in matching:
                prod.category = new
            self.db.commit()

        return {
            "old_category": old,
            "new_category": new,
            "updated_count": len(matching),
        }
