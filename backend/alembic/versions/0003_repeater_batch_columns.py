"""Add batch_id and payload_value to repeater_requests (for Intruder)

Revision ID: 0003
Revises: 0002
Create Date: 2026-08-02
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("repeater_requests", sa.Column("batch_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.add_column("repeater_requests", sa.Column("payload_value", sa.String(1000), nullable=True))
    op.create_index("ix_repeater_requests_batch_id", "repeater_requests", ["batch_id"])


def downgrade() -> None:
    op.drop_index("ix_repeater_requests_batch_id", table_name="repeater_requests")
    op.drop_column("repeater_requests", "payload_value")
    op.drop_column("repeater_requests", "batch_id")
