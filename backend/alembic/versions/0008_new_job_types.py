"""Add port_scan and content_discovery job types

Revision ID: 0008
Revises: 0007
Create Date: 2026-08-15
"""
from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # ALTER TYPE ... ADD VALUE cannot run inside a normal transaction block.
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE jobtype ADD VALUE IF NOT EXISTS 'port_scan'")
        op.execute("ALTER TYPE jobtype ADD VALUE IF NOT EXISTS 'content_discovery'")


def downgrade() -> None:
    # Postgres doesn't support removing enum values directly; a downgrade
    # would require recreating the type. Left as a no-op since this is
    # additive and safe to leave in place.
    pass
