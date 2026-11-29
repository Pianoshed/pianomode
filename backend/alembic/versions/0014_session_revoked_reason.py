"""user_sessions.revoked_reason: tell a signed-out device why

Revision ID: 0014
Revises: 0013
"""

import sqlalchemy as sa

from alembic import op

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user_sessions", sa.Column("revoked_reason", sa.String(24), nullable=True))


def downgrade() -> None:
    op.drop_column("user_sessions", "revoked_reason")
