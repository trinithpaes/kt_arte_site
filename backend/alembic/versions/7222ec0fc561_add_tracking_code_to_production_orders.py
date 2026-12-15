"""add tracking code to production orders

Revision ID: 7222ec0fc561
Revises: ca49b87f4a99
Create Date: 2026-12-15 17:33:17.844387

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '7222ec0fc561'
down_revision: Union[str, Sequence[str], None] = 'ca49b87f4a99'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'production_orders',
        sa.Column('tracking_code', sa.String(length=20), nullable=True),
    )
    op.execute(
        sa.text(
            "UPDATE production_orders "
            "SET tracking_code = 'KT-' || upper(substr(md5(id::text), 1, 6)) "
            "WHERE tracking_code IS NULL"
        )
    )
    op.alter_column('production_orders', 'tracking_code', nullable=False)
    op.create_unique_constraint(
        op.f('uq_production_orders_tracking_code'),
        'production_orders',
        ['tracking_code'],
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(
        op.f('uq_production_orders_tracking_code'),
        'production_orders',
        type_='unique',
    )
    op.drop_column('production_orders', 'tracking_code')
