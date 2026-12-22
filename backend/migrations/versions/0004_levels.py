"""levels, and topics that have a part for each level"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JSONB = postgresql.JSONB(astext_type=sa.Text())


def upgrade() -> None:
    op.create_table(
        "levels",
        sa.Column("language", sa.String(), nullable=False),
        sa.Column("code", sa.String(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("title", JSONB, nullable=False),
        sa.Column("about", JSONB, nullable=False),
        sa.Column("start", JSONB, nullable=False),
        sa.PrimaryKeyConstraint("language", "code"),
    )
    op.create_table(
        "topics",
        sa.Column("code", sa.String(), nullable=False),
        sa.Column("section_code", sa.String(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("title", JSONB, nullable=False),
        sa.Column("example", JSONB, nullable=False),
        sa.ForeignKeyConstraint(["section_code"], ["sections.code"]),
        sa.PrimaryKeyConstraint("code"),
    )
    # The content is loaded right after the migrations and fills all of this. Exercises, answers and
    # review cards point at skills, so the skills stay.
    op.add_column("skills", sa.Column("topic_code", sa.String(), nullable=True))
    op.create_foreign_key("skills_topic_code_fkey", "skills", "topics", ["topic_code"], ["code"])
    op.drop_constraint("skills_section_code_fkey", "skills", type_="foreignkey")
    op.drop_column("skills", "section_code")
    op.drop_column("skills", "name")
    op.drop_column("skills", "example")
    op.alter_column("skills", "title", nullable=True)
    op.add_column("users", sa.Column("level", sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "level")
    op.execute("update skills set title = '{}'::jsonb where title is null")
    op.alter_column("skills", "title", nullable=False)
    op.add_column(
        "skills", sa.Column("example", JSONB, nullable=False, server_default=sa.text("'{}'::jsonb"))
    )
    op.add_column("skills", sa.Column("name", sa.String(), nullable=False, server_default=""))
    op.alter_column("skills", "example", server_default=None)
    op.alter_column("skills", "name", server_default=None)
    op.add_column("skills", sa.Column("section_code", sa.String(), nullable=True))
    op.create_foreign_key(
        "skills_section_code_fkey", "skills", "sections", ["section_code"], ["code"]
    )
    op.drop_constraint("skills_topic_code_fkey", "skills", type_="foreignkey")
    op.drop_column("skills", "topic_code")
    op.drop_table("topics")
    op.drop_table("levels")
