"""the page of an exam, and the date that the user has chosen"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Exams are content: they are loaded again at every start.
    op.execute("DELETE FROM exams")
    op.add_column(
        "exams", sa.Column("page", postgresql.JSONB(astext_type=sa.Text()), nullable=False)
    )
    op.add_column("users", sa.Column("exam_date", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "exam_date")
    op.drop_column("exams", "page")
