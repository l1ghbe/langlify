"""Use case: read the page of a topic: a rule, a word list or letters."""

from typing import Annotated

from pydantic import Field, TypeAdapter
from sqlalchemy.orm import Session

from app.content import LetterPage, Page, RulePage, WordPage
from app.db.models import Rule
from app.services.practice import NotFoundError

_page: TypeAdapter[Page] = TypeAdapter(
    Annotated[RulePage | WordPage | LetterPage, Field(discriminator="kind")]
)


def read_page(session: Session, skill_code: str) -> Page:
    row = session.get(Rule, skill_code)
    if row is None:
        raise NotFoundError(skill_code)
    return _page.validate_python(row.payload)
