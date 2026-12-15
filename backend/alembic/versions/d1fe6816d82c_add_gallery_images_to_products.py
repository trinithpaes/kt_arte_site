"""add gallery images to products

Revision ID: d1fe6816d82c
Revises: ffe0b31468db
Create Date: 2026-12-15 11:38:26.331860

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'd1fe6816d82c'
down_revision: Union[str, Sequence[str], None] = 'ffe0b31468db'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'products',
        sa.Column(
            'gallery_images',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )
    op.execute(
        sa.text(
            "UPDATE products "
            "SET gallery_images = jsonb_build_array(image_url) "
            "WHERE image_url IS NOT NULL AND length(trim(image_url)) > 0"
        )
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('products', 'gallery_images')
