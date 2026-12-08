"""Add bugcrowd_connections table

Revision ID: 0005
Revises: 0004
Create Date: 2026-08-15
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "bugcrowd_connections",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False, unique=True),
        sa.Column("encrypted_token", sa.String(1000), nullable=False),
        sa.Column("bugcrowd_username", sa.String(255), nullable=True),
    )
    op.create_index("ix_bugcrowd_connections_id", "bugcrowd_connections", ["id"])


def downgrade() -> None:
    op.drop_table("bugcrowd_connections")
