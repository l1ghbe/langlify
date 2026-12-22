"""What the API receives and returns."""

from pydantic import BaseModel, Field

from app.content import BaseLanguage
from app.domain.answers import Verdict
from app.services.practice import State


class MeOut(BaseModel):
    product_name: str
    base_language: BaseLanguage
    ui_language: BaseLanguage


class MeUpdate(BaseModel):
    base_language: BaseLanguage | None = None
    ui_language: BaseLanguage | None = None


class ExerciseOut(BaseModel):
    """Sent before the answer, so it must not contain the solution."""

    id: str
    before: str
    after: str
    options: list[str]
    translation: str
    state: State


class SkillOut(BaseModel):
    code: str
    level: str
    title: str
    exercises: list[ExerciseOut]


class AttemptIn(BaseModel):
    answer: str = Field(min_length=1, max_length=200)


class AttemptOut(BaseModel):
    verdict: Verdict
    accepted: str
    solution: str
    reason: str
    # Counted here, because the server clock can be moved during development.
    returns_in_days: int | None
