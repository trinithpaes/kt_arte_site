"""add cnpj to store settings

Revision ID: ffe0b31468db
Revises: 30a9f699ac5c
Create Date: 2026-12-11 19:45:03.243582

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ffe0b31468db'
down_revision: Union[str, Sequence[str], None] = '30a9f699ac5c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'store_settings',
        sa.Column('cnpj', sa.String(length=30), server_default='', nullable=False),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('store_settings', 'cnpj')
