"""the user chooses a language to learn"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0016"
down_revision: str | None = "0015"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "languages",
        sa.Column("code", sa.String(), primary_key=True),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("title", postgresql.JSONB(none_as_null=True), nullable=False),
        sa.Column("hello", sa.String(), nullable=False),
        sa.Column("about", postgresql.JSONB(none_as_null=True), nullable=False),
    )
    op.create_table(
        "paused_languages",
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("language", sa.String(), primary_key=True),
        sa.Column("level", sa.String(), nullable=True),
        sa.Column("exam", sa.String(), nullable=True),
        sa.Column("exam_date", sa.Date(), nullable=True),
    )
    # Everybody who is here already learns Polish, and nothing changes for them.
    op.alter_column("users", "target_language", nullable=True)


def downgrade() -> None:
    op.execute("update users set target_language = 'pl' where target_language is null")
    op.alter_column("users", "target_language", nullable=False)
    op.drop_table("paused_languages")
    op.drop_table("languages")
