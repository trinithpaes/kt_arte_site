"""add_single_open_cash_register_index

Revision ID: 35616132b404
Revises: 140499591117
Create Date: 2026-12-04 23:17:02.926656

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '35616132b404'
down_revision: Union[str, Sequence[str], None] = '140499591117'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_index(
        "uq_cash_registers_single_open",
        "cash_registers",
        ["status"],
        unique=True,
        postgresql_where=sa.text("status = 'open'"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(
        "uq_cash_registers_single_open",
        table_name="cash_registers",
        postgresql_where=sa.text("status = 'open'"),
    )
