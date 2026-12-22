"""Use cases: the list of topics, and the rule page of a topic."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.content import RulePage
from app.db.models import Rule, Skill
from app.services.practice import NotFoundError


def list_topics(session: Session) -> list[tuple[Skill, RulePage]]:
    rows = session.execute(
        select(Skill, Rule).join(Rule, Rule.skill_code == Skill.code).order_by(Skill.code)
    ).all()
    return [(skill, RulePage.model_validate(rule.payload)) for skill, rule in rows]


def read_rule(session: Session, skill_code: str) -> RulePage:
    row = session.get(Rule, skill_code)
    if row is None:
        raise NotFoundError(skill_code)
    return RulePage.model_validate(row.payload)
