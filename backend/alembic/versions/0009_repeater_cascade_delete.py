"""Add ON DELETE CASCADE to repeater_requests.target_id

Revision ID: 0009
Revises: 0008
Create Date: 2026-08-16
"""
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("repeater_requests_target_id_fkey", "repeater_requests", type_="foreignkey")
    op.create_foreign_key(
        "repeater_requests_target_id_fkey",
        "repeater_requests",
        "targets",
        ["target_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade() -> None:
    op.drop_constraint("repeater_requests_target_id_fkey", "repeater_requests", type_="foreignkey")
    op.create_foreign_key(
        "repeater_requests_target_id_fkey",
        "repeater_requests",
        "targets",
        ["target_id"],
        ["id"],
    )
