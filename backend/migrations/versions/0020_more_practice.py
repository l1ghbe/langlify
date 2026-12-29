"""more practice: phrases that do not count towards a finished topic"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0020"
down_revision: str | None = "0019"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "exercises",
        sa.Column("is_extra", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.alter_column("exercises", "is_extra", server_default=None)


def downgrade() -> None:
    op.drop_column("exercises", "is_extra")
