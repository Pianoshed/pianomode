"""payments.period: what one unit of payments.months is (day, week or month)

Revision ID: 0016
Revises: 0015
"""

import sqlalchemy as sa

from alembic import op

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Every payment so far was bought by the month.
    op.add_column(
        "payments",
        sa.Column("period", sa.String(5), nullable=False, server_default="month"),
    )


def downgrade() -> None:
    op.drop_column("payments", "period")
