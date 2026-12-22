"""HTTP routes: translate requests into use cases, and results into JSON."""

from typing import cast

from fastapi import APIRouter
from sqlalchemy import text

from app.api.deps import BaseLanguageDep, NowDep, SessionDep, SettingsDep, UserDep
from app.api.schemas import (
    AttemptIn,
    AttemptOut,
    ExampleOut,
    ExerciseOut,
    HomeOut,
    MeOut,
    MeUpdate,
    NextTopicOut,
    RuleOut,
    SectionOut,
    SkillOut,
    TopicOut,
    WordListOut,
)
from app.content import BaseLanguage, WordPage
from app.db.models import User
from app.domain.schedule import days_until
from app.services.home import TopicProgress, read_home
from app.services.practice import PracticeItem, answer_exercise, list_due, list_practice
from app.services.rules import read_page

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


@router.get("/home")
def read_home_screen(
    session: SessionDep, user: UserDep, language: BaseLanguageDep, now: NowDep
) -> HomeOut:
    home = read_home(session, user, now)

    def topic(item: TopicProgress) -> TopicOut:
        example = item.skill.example
        return TopicOut(
            code=item.skill.code,
            name=item.skill.name,
            title=item.skill.title[language],
            example=ExampleOut(text=example["text"], translation=example["translation"][language]),
            total=item.total,
            answered=item.answered,
            due=item.due,
        )

    following = home.next_topic
    return HomeOut(
        language=user.target_language,
        due=home.due,
        next_topic=NextTopicOut(
            code=following.skill.code,
            name=following.skill.name,
            is_started=home.next_is_started,
        )
        if following
        else None,
        sections=[
            SectionOut(
                code=section.code,
                title=section.title[language],
                about=section.about[language],
                topics=[topic(item) for item in topics],
            )
            for section, topics in home.sections
        ],
    )


def _exercise(item: PracticeItem, language: BaseLanguage) -> ExerciseOut:
    return ExerciseOut(
        id=item.exercise.id,
        skill=item.skill.code,
        topic=item.skill.name,
        kind=item.exercise.kind,
        before=item.exercise.before,
        after=item.exercise.after,
        options=item.exercise.options,
        translation=item.exercise.translation.in_language(language),
        state=item.state,
    )


@router.get("/reviews/due")
def read_due(
    session: SessionDep, user: UserDep, language: BaseLanguageDep, now: NowDep
) -> list[ExerciseOut]:
    return [_exercise(item, language) for item in list_due(session, user, now)]


@router.get("/skills/{code}")
def read_skill(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep, now: NowDep
) -> SkillOut:
    skill, items = list_practice(session, user, code, now)
    return SkillOut(
        code=skill.code,
        level=skill.level,
        title=skill.title[language],
        exercises=[_exercise(item, language) for item in items],
    )


@router.get("/skills/{code}/rule")
def read_skill_page(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> RuleOut | WordListOut:
    page = read_page(session, code)
    if isinstance(page, WordPage):
        return WordListOut.of(page, language)
    return RuleOut.of(page, language)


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
