"""sections of the home screen, and the language being learned"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "sections",
        sa.Column("code", sa.String(), nullable=False),
        sa.Column("language", sa.String(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("title", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("about", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.PrimaryKeyConstraint("code"),
    )
    # The content is loaded right after the migrations and fills these columns.
    # The defaults are only for the rows that already exist.
    op.add_column("skills", sa.Column("section_code", sa.String(), nullable=True))
    op.create_foreign_key(
        "skills_section_code_fkey", "skills", "sections", ["section_code"], ["code"]
    )
    op.add_column("skills", sa.Column("position", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("skills", sa.Column("name", sa.String(), nullable=False, server_default=""))
    op.add_column(
        "skills",
        sa.Column(
            "example",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
    )
    op.add_column(
        "users", sa.Column("target_language", sa.String(), nullable=False, server_default="pl")
    )
    for table, column in (
        ("skills", "position"),
        ("skills", "name"),
        ("skills", "example"),
        ("users", "target_language"),
    ):
        op.alter_column(table, column, server_default=None)


def downgrade() -> None:
    op.drop_column("users", "target_language")
    op.drop_column("skills", "example")
    op.drop_column("skills", "name")
    op.drop_column("skills", "position")
    op.drop_constraint("skills_section_code_fkey", "skills", type_="foreignkey")
    op.drop_column("skills", "section_code")
    op.drop_table("sections")
