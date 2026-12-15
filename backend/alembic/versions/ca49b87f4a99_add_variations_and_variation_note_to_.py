"""add variations and variation note to products

Revision ID: ca49b87f4a99
Revises: d1fe6816d82c
Create Date: 2026-12-15 13:40:30.425258

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = 'ca49b87f4a99'
down_revision: Union[str, Sequence[str], None] = 'd1fe6816d82c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'products',
        sa.Column(
            'variations',
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
    )
    op.add_column('products', sa.Column('variation_note', sa.String(length=255), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('products', 'variation_note')
    op.drop_column('products', 'variations')
