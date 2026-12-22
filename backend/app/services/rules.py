"""Use case: read the rule page of a topic."""

from sqlalchemy.orm import Session

from app.content import RulePage
from app.db.models import Rule
from app.services.practice import NotFoundError


def read_rule(session: Session, skill_code: str) -> RulePage:
    row = session.get(Rule, skill_code)
    if row is None:
        raise NotFoundError(skill_code)
    return RulePage.model_validate(row.payload)
