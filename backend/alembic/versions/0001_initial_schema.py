"""Initial schema: users, programs, targets, jobs, findings

Revision ID: 0001
Revises:
Create Date: 2026-07-27
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

target_type_enum = postgresql.ENUM("domain", "wildcard", "ip", "url", name="targettype", create_type=False)
job_type_enum = postgresql.ENUM(
    "subdomain_enum", "http_probe", "crawl", "vuln_scan", "full_recon", name="jobtype", create_type=False
)
job_status_enum = postgresql.ENUM("queued", "running", "success", "failed", "cancelled", name="jobstatus", create_type=False)
finding_type_enum = postgresql.ENUM("subdomain", "live_host", "endpoint", "vulnerability", name="findingtype", create_type=False)
severity_enum = postgresql.ENUM("info", "low", "medium", "high", "critical", name="severity", create_type=False)


def upgrade() -> None:
    bind = op.get_bind()
    target_type_enum.create(bind, checkfirst=True)
    job_type_enum.create(bind, checkfirst=True)
    job_status_enum.create(bind, checkfirst=True)
    finding_type_enum.create(bind, checkfirst=True)
    severity_enum.create(bind, checkfirst=True)

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("hashed_password", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=True),
        sa.Column("is_active", sa.Boolean(), default=True),
        sa.Column("is_superuser", sa.Boolean(), default=False),
    )
    op.create_index("ix_users_email", "users", ["email"])
    op.create_index("ix_users_id", "users", ["id"])

    op.create_table(
        "programs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("platform", sa.String(100), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("policy_url", sa.String(500), nullable=True),
        sa.Column("is_active", sa.Boolean(), default=True),
        sa.Column("owner_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
    )
    op.create_index("ix_programs_id", "programs", ["id"])

    op.create_table(
        "targets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("value", sa.String(500), nullable=False),
        sa.Column("type", target_type_enum, nullable=False),
        sa.Column("in_scope", sa.Boolean(), default=True),
        sa.Column("notes", sa.String(1000), nullable=True),
        sa.Column("program_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("programs.id"), nullable=False),
    )
    op.create_index("ix_targets_id", "targets", ["id"])
    op.create_index("ix_targets_value", "targets", ["value"])

    op.create_table(
        "jobs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("job_type", job_type_enum, nullable=False),
        sa.Column("status", job_status_enum, nullable=False, server_default="queued"),
        sa.Column("celery_task_id", sa.String(255), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("raw_output_path", sa.String(500), nullable=True),
        sa.Column("target_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("targets.id"), nullable=False),
    )
    op.create_index("ix_jobs_id", "jobs", ["id"])
    op.create_index("ix_jobs_celery_task_id", "jobs", ["celery_task_id"])

    op.create_table(
        "findings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("finding_type", finding_type_enum, nullable=False),
        sa.Column("severity", severity_enum, nullable=False, server_default="info"),
        sa.Column("title", sa.String(500), nullable=False),
        sa.Column("matched_at", sa.String(1000), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("tool", sa.String(100), nullable=False),
        sa.Column("metadata_json", postgresql.JSONB(), server_default="{}"),
        sa.Column("is_new", sa.Boolean(), default=True),
        sa.Column("job_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("jobs.id"), nullable=False),
    )
    op.create_index("ix_findings_id", "findings", ["id"])


def downgrade() -> None:
    op.drop_table("findings")
    op.drop_table("jobs")
    op.drop_table("targets")
    op.drop_table("programs")
    op.drop_table("users")

    bind = op.get_bind()
    severity_enum.drop(bind, checkfirst=True)
    finding_type_enum.drop(bind, checkfirst=True)
    job_status_enum.drop(bind, checkfirst=True)
    job_type_enum.drop(bind, checkfirst=True)
    target_type_enum.drop(bind, checkfirst=True)
