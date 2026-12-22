"""Database tables."""

from datetime import datetime
from typing import Any, ClassVar
from uuid import UUID, uuid4

from sqlalchemy import DateTime, ForeignKey, Index, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    type_annotation_map: ClassVar[dict[Any, Any]] = {
        datetime: DateTime(timezone=True),
        dict[str, Any]: JSONB,
    }


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    display_name: Mapped[str]
    base_language: Mapped[str]
    # None: the buttons follow the language of explanations.
    ui_language: Mapped[str | None]


class Skill(Base):
    __tablename__ = "skills"

    code: Mapped[str] = mapped_column(primary_key=True)
    language: Mapped[str]
    level: Mapped[str]
    title: Mapped[dict[str, Any]]


class Exercise(Base):
    __tablename__ = "exercises"

    id: Mapped[str] = mapped_column(primary_key=True)
    skill_code: Mapped[str] = mapped_column(ForeignKey("skills.code"), index=True)
    position: Mapped[int]
    kind: Mapped[str]
    payload: Mapped[dict[str, Any]]
    # Exercises removed from the content are hidden, so that the history stays complete.
    is_active: Mapped[bool] = mapped_column(default=True)


class Rule(Base):
    """The rule page of a topic: when it is needed and what changes."""

    __tablename__ = "rules"

    skill_code: Mapped[str] = mapped_column(ForeignKey("skills.code"), primary_key=True)
    payload: Mapped[dict[str, Any]]


class Attempt(Base):
    __tablename__ = "attempts"
    __table_args__ = (Index("ix_attempts_user_exercise", "user_id", "exercise_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    exercise_id: Mapped[str] = mapped_column(ForeignKey("exercises.id"))
    answer: Mapped[str]
    verdict: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class ReviewCard(Base):
    __tablename__ = "review_cards"
    __table_args__ = (Index("ix_review_cards_user_due", "user_id", "due_at"),)

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    exercise_id: Mapped[str] = mapped_column(ForeignKey("exercises.id"), primary_key=True)
    stage: Mapped[int]
    due_at: Mapped[datetime]
    learned_at: Mapped[datetime | None]

    exercise: Mapped[Exercise] = relationship()
