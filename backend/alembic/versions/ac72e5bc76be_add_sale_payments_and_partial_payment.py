"""add_sale_payments_and_partial_payment

Revision ID: ac72e5bc76be
Revises: 35616132b404
Create Date: 2026-12-04 23:51:37.752988

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ac72e5bc76be'
down_revision: Union[str, Sequence[str], None] = '35616132b404'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "sale_payments",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("sale_id", sa.UUID(), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("payment_method", sa.String(length=30), server_default="pix", nullable=False),
        sa.Column("notes", sa.String(length=255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("amount > 0", name="ck_sale_payments_amount_positive"),
        sa.ForeignKeyConstraint(["sale_id"], ["sales.id"], name=op.f("fk_sale_payments_sale_id_sales"), ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sale_payments")),
    )
    op.create_index("ix_sale_payments_created_at", "sale_payments", ["created_at"], unique=False)
    op.create_index("ix_sale_payments_sale_id", "sale_payments", ["sale_id"], unique=False)

    op.add_column(
        "sales",
        sa.Column("amount_paid", sa.Numeric(precision=12, scale=2), server_default="0", nullable=False),
    )
    op.create_check_constraint(
        "ck_sales_amount_paid_non_negative", "sales", "amount_paid >= 0"
    )

    # Backfill: vendas já pagas recebem amount_paid = total_amount e histórico em sale_payments
    op.execute(
        "UPDATE sales SET amount_paid = total_amount WHERE status = 'paid' AND total_amount > 0"
    )
    op.execute(
        """
        INSERT INTO sale_payments (id, sale_id, amount, payment_method, notes, created_at)
        SELECT gen_random_uuid(), id, total_amount, payment_method, 'Pagamento integral', created_at
        FROM sales
        WHERE status = 'paid' AND total_amount > 0
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint("ck_sales_amount_paid_non_negative", "sales", type_="check")
    op.drop_column("sales", "amount_paid")
    op.drop_index("ix_sale_payments_sale_id", table_name="sale_payments")
    op.drop_index("ix_sale_payments_created_at", table_name="sale_payments")
    op.drop_table("sale_payments")
