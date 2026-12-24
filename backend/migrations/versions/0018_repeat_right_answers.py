"""right answers come back too"""

from collections.abc import Sequence

from alembic import op

revision: str = "0018"
down_revision: str | None = "0017"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # An exercise without a card was never wrong. It gets the card it would have now.
    op.execute(
        """
        insert into review_cards (user_id, exercise_id, stage, due_at)
        select user_id, exercise_id, 1, max(created_at) + interval '7 days'
        from attempts
        where not exists (
            select 1 from review_cards
            where review_cards.user_id = attempts.user_id
              and review_cards.exercise_id = attempts.exercise_id
        )
        group by user_id, exercise_id
        """
    )


def downgrade() -> None:
    """The cards stay: the old version understands them."""
