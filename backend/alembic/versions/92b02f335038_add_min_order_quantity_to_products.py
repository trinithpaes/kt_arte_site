"""add min order quantity to products

Revision ID: 92b02f335038
Revises: 7222ec0fc561
Create Date: 2026-12-16 13:50:51.585551

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '92b02f335038'
down_revision: Union[str, Sequence[str], None] = '7222ec0fc561'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "products",
        sa.Column("min_order_quantity", sa.Integer(), server_default="1", nullable=False),
    )
    op.create_check_constraint(
        "ck_products_min_order_quantity_positive",
        "products",
        "min_order_quantity >= 1",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("ck_products_min_order_quantity_positive", "products", type_="check")
    op.drop_column("products", "min_order_quantity")
