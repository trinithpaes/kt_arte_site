"""add_product_recipe_and_extra_cost

Revision ID: 30a9f699ac5c
Revises: ac72e5bc76be
Create Date: 2026-12-08 14:02:27.568500

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '30a9f699ac5c'
down_revision: Union[str, Sequence[str], None] = 'ac72e5bc76be'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "product_materials",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("product_id", sa.UUID(), nullable=False),
        sa.Column("raw_material_id", sa.UUID(), nullable=False),
        sa.Column("quantity", sa.Numeric(precision=12, scale=3), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("quantity > 0", name="ck_product_materials_quantity_positive"),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"], name=op.f("fk_product_materials_product_id_products"), ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["raw_material_id"], ["raw_materials.id"], name=op.f("fk_product_materials_raw_material_id_raw_materials"), ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_product_materials")),
        sa.UniqueConstraint("product_id", "raw_material_id", name="uq_product_materials_pair"),
    )
    op.create_index("ix_product_materials_product_id", "product_materials", ["product_id"], unique=False)
    op.create_index("ix_product_materials_raw_material_id", "product_materials", ["raw_material_id"], unique=False)
    op.add_column("production_orders", sa.Column("recipe_applied_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("products", sa.Column("extra_cost", sa.Numeric(precision=12, scale=2), server_default="0", nullable=False))
    op.create_check_constraint("ck_products_extra_cost_non_negative", "products", "extra_cost >= 0")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("ck_products_extra_cost_non_negative", "products", type_="check")
    op.drop_column("products", "extra_cost")
    op.drop_column("production_orders", "recipe_applied_at")
    op.drop_index("ix_product_materials_raw_material_id", table_name="product_materials")
    op.drop_index("ix_product_materials_product_id", table_name="product_materials")
    op.drop_table("product_materials")
