"""Add auth_cookie to targets (authenticated scanning)

Revision ID: 0006
Revises: 0005
Create Date: 2026-08-15
"""
import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("targets", sa.Column("auth_cookie", sa.String(2000), nullable=True))


def downgrade() -> None:
    op.drop_column("targets", "auth_cookie")
