"""Add status and notes to findings

Revision ID: 0007
Revises: 0006
Create Date: 2026-08-15
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

finding_status_enum = postgresql.ENUM(
    "new", "triaged", "reported", "resolved", "false_positive", name="findingstatus"
)


def upgrade() -> None:
    bind = op.get_bind()
    finding_status_enum.create(bind, checkfirst=True)
    op.add_column(
        "findings",
        sa.Column(
            "status",
            postgresql.ENUM("new", "triaged", "reported", "resolved", "false_positive", name="findingstatus", create_type=False),
            nullable=False,
            server_default="new",
        ),
    )
    op.add_column("findings", sa.Column("notes", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("findings", "notes")
    op.drop_column("findings", "status")
    bind = op.get_bind()
    finding_status_enum.drop(bind, checkfirst=True)
