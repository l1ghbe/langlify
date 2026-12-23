"""the roadmap of a level goes in stages"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0015"
down_revision: str | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # The content is loaded again after the migration and fills the stages.
    op.add_column(
        "levels", sa.Column("stages", postgresql.JSONB(), nullable=False, server_default="[]")
    )
    op.alter_column("levels", "stages", server_default=None)


def downgrade() -> None:
    op.drop_column("levels", "stages")
