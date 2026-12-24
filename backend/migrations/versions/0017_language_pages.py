"""a flag and a page about each language"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0017"
down_revision: str | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The list is filled from the content every time the app starts, so nothing is lost.
    op.execute("delete from languages")
    op.add_column(
        "languages", sa.Column("page", postgresql.JSONB(none_as_null=True), nullable=False)
    )


def downgrade() -> None:
    op.drop_column("languages", "page")
