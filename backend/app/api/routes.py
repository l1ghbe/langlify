"""HTTP routes: translate requests into use cases, and results into JSON."""

from typing import cast

from fastapi import APIRouter
from sqlalchemy import text

from app.api.deps import BaseLanguageDep, NowDep, SessionDep, SettingsDep, UserDep
from app.api.schemas import (
    AttemptIn,
    AttemptOut,
    ExerciseOut,
    MeOut,
    MeUpdate,
    RuleOut,
    SkillOut,
    TopicOut,
)
from app.content import BaseLanguage
from app.db.models import User
from app.domain.schedule import days_until
from app.services.practice import answer_exercise, list_practice
from app.services.rules import list_topics, read_rule

router = APIRouter(prefix="/api")


@router.get("/health")
def health(session: SessionDep) -> dict[str, str]:
    session.execute(text("select 1"))
    return {"status": "ok"}


def _me(user: User, product_name: str) -> MeOut:
    return MeOut(
        product_name=product_name,
        base_language=cast(BaseLanguage, user.base_language),
        ui_language=cast(BaseLanguage, user.ui_language or user.base_language),
    )


@router.get("/me")
def read_me(user: UserDep, settings: SettingsDep) -> MeOut:
    return _me(user, settings.product_name)


@router.patch("/me")
def update_me(changes: MeUpdate, user: UserDep, settings: SettingsDep) -> MeOut:
    if changes.base_language is not None:
        user.base_language = changes.base_language
    if "ui_language" in changes.model_fields_set:
        user.ui_language = changes.ui_language
    return _me(user, settings.product_name)


@router.get("/skills")
def read_skills(session: SessionDep, language: BaseLanguageDep) -> list[TopicOut]:
    return [
        TopicOut(code=skill.code, name=rule.name, title=skill.title[language])
        for skill, rule in list_topics(session)
    ]


@router.get("/skills/{code}")
def read_skill(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep, now: NowDep
) -> SkillOut:
    skill, items = list_practice(session, user, code, now)
    return SkillOut(
        code=skill.code,
        level=skill.level,
        title=skill.title[language],
        exercises=[
            ExerciseOut(
                id=item.exercise.id,
                before=item.exercise.before,
                after=item.exercise.after,
                options=item.exercise.options,
                translation=item.exercise.translation.in_language(language),
                state=item.state,
            )
            for item in items
        ],
    )


@router.get("/skills/{code}/rule")
def read_skill_rule(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> RuleOut:
    return RuleOut.of(read_rule(session, code), language)


@router.post("/exercises/{exercise_id}/attempts", status_code=201)
def create_attempt(
    exercise_id: str,
    body: AttemptIn,
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
    now: NowDep,
) -> AttemptOut:
    result = answer_exercise(session, user, exercise_id, body.answer, now)
    exercise = result.exercise
    reason = exercise.mistakes.get(body.answer, exercise.reason)
    return AttemptOut(
        verdict=result.verdict,
        accepted=exercise.accepted[0],
        solution=exercise.solution,
        reason=reason.in_language(language),
        returns_in_days=days_until(result.returns_at, now) if result.returns_at else None,
    )
