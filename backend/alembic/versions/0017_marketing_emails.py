"""marketing emails: users.marketing_emails opt-in, campaigns and their deliveries

Revision ID: 0017
Revises: 0016
"""

import sqlalchemy as sa

from alembic import op

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Opt-in: nobody who signed up before this existed has agreed to marketing emails.
    op.add_column(
        "users",
        sa.Column("marketing_emails", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.create_table(
        "marketing_campaigns",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("subject", sa.String(200), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("audience", sa.String(16), nullable=False),
        sa.Column("status", sa.String(12), nullable=False),
        sa.Column("total", sa.Integer(), nullable=False),
        sa.Column("sent", sa.Integer(), nullable=False),
        sa.Column("failed", sa.Integer(), nullable=False),
        sa.Column("created_by_id", sa.Uuid(), nullable=True),
        sa.Column("created_by_email", sa.String(320), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["created_by_id"],
            ["users.id"],
            name="fk_marketing_campaigns_created_by_id_users",
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_marketing_campaigns"),
    )
    op.create_index("ix_marketing_campaigns_status", "marketing_campaigns", ["status"])
    op.create_table(
        "marketing_deliveries",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("campaign_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["campaign_id"],
            ["marketing_campaigns.id"],
            name="fk_marketing_deliveries_campaign_id_marketing_campaigns",
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name="fk_marketing_deliveries_user_id_users",
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name="pk_marketing_deliveries"),
        sa.UniqueConstraint(
            "campaign_id", "user_id", name="uq_marketing_deliveries_campaign_id"
        ),
    )
    op.create_index("ix_marketing_deliveries_campaign_id", "marketing_deliveries", ["campaign_id"])
    op.create_index("ix_marketing_deliveries_user_id", "marketing_deliveries", ["user_id"])


def downgrade() -> None:
    op.drop_table("marketing_deliveries")
    op.drop_index("ix_marketing_campaigns_status", table_name="marketing_campaigns")
    op.drop_table("marketing_campaigns")
    op.drop_column("users", "marketing_emails")
