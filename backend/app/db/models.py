"""Database tables."""

from datetime import date, datetime
from typing import Any, ClassVar
from uuid import UUID, uuid4

from sqlalchemy import BigInteger, DateTime, ForeignKey, Identity, Index, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    type_annotation_map: ClassVar[dict[Any, Any]] = {
        datetime: DateTime(timezone=True),
        dict[str, Any]: JSONB(none_as_null=True),
    }


class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("email", name="uq_users_email"),)

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    display_name: Mapped[str]
    # The language being learned. None: a new user has not chosen one yet.
    target_language: Mapped[str | None]
    base_language: Mapped[str]
    # None: the buttons follow the language of explanations.
    ui_language: Mapped[str | None]
    # Where the roadmap of this language opens. None: the user has not been asked yet.
    level: Mapped[str | None]
    # The exam the user prepares for. It is a goal, so it is kept apart from the level.
    exam: Mapped[str | None]
    # The first day of an official session.
    exam_date: Mapped[date | None]
    # In lower case. None: this user was here before accounts, see sign_up.
    email: Mapped[str | None]
    # None: signs in some other way, not with a password.
    password_hash: Mapped[str | None]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())


class PausedLanguage(Base):
    """The level and the goal in a language that the user has left for another one. They wait here
    and move back to `users` with the language. Answers and mistakes need no such place: they
    belong to exercises, and an exercise belongs to one language."""

    __tablename__ = "paused_languages"

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    language: Mapped[str] = mapped_column(primary_key=True)
    level: Mapped[str | None]
    exam: Mapped[str | None]
    exam_date: Mapped[date | None]


class LearnedLanguage(Base):
    """A language that can be learned. Loaded from the content, like everything below."""

    __tablename__ = "languages"

    code: Mapped[str] = mapped_column(primary_key=True)
    position: Mapped[int]
    name: Mapped[str]
    title: Mapped[dict[str, Any]]
    hello: Mapped[str]
    about: Mapped[dict[str, Any]]
    # The flag and the facts, see LanguagePage.
    page: Mapped[dict[str, Any]]


class OAuthAccount(Base):
    """An account of another service, for now Google, that opens an account here."""

    __tablename__ = "oauth_accounts"
    __table_args__ = (
        UniqueConstraint("user_id", "provider", name="uq_oauth_accounts_user_provider"),
    )

    provider: Mapped[str] = mapped_column(primary_key=True)
    # The id of the person there. Not the email: that can change.
    subject: Mapped[str] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    created_at: Mapped[datetime]


class RefreshToken(Base):
    """Keeps a session open. Every use replaces it with a new one of the same session."""

    __tablename__ = "refresh_tokens"

    # Only the hash: a copy of the database does not let anybody in.
    token_hash: Mapped[str] = mapped_column(primary_key=True)
    session_id: Mapped[UUID] = mapped_column(index=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[datetime]
    used_at: Mapped[datetime | None]


class FailedSignIn(Base):
    """Slows down guessing. The email may belong to nobody."""

    __tablename__ = "failed_sign_ins"
    __table_args__ = (Index("ix_failed_sign_ins_email", "email", "created_at"),)

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    email: Mapped[str]
    created_at: Mapped[datetime]


class Level(Base):
    """A step of the roadmap, for example A1."""

    __tablename__ = "levels"

    language: Mapped[str] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(primary_key=True)
    position: Mapped[int]
    title: Mapped[dict[str, Any]]
    about: Mapped[dict[str, Any]]
    start: Mapped[dict[str, Any]]
    # Titles and codes of parts, in order.
    stages: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)
    # What the level means and its test, as in Rule. None: not written yet.
    page: Mapped[dict[str, Any] | None]


class Exam(Base):
    """A goal of the user, for example the state exam at B1."""

    __tablename__ = "exams"

    code: Mapped[str] = mapped_column(primary_key=True)
    language: Mapped[str]
    position: Mapped[int]
    level: Mapped[str]
    title: Mapped[dict[str, Any]]
    start: Mapped[dict[str, Any]]
    # The validated file of the exam, as in Rule.
    page: Mapped[dict[str, Any]]


class Section(Base):
    """A tab, for example all cases."""

    __tablename__ = "sections"

    code: Mapped[str] = mapped_column(primary_key=True)
    language: Mapped[str]
    position: Mapped[int]
    title: Mapped[dict[str, Any]]
    about: Mapped[dict[str, Any]]
    # One word in every topic of the section. None: there is nothing to compare.
    comparison: Mapped[dict[str, Any] | None]
    # Verbs in all tenses, on one line. None: the section is not about verbs.
    tenses: Mapped[dict[str, Any] | None]


class Topic(Base):
    """What the user sees as one topic. It has a part for every level where it grows."""

    __tablename__ = "topics"

    code: Mapped[str] = mapped_column(primary_key=True)
    section_code: Mapped[str] = mapped_column(ForeignKey("sections.code"))
    position: Mapped[int]
    name: Mapped[str]
    title: Mapped[dict[str, Any]]
    example: Mapped[dict[str, Any]]


class Skill(Base):
    """A part of a topic at one level: one page and its exercises. It may be not written yet."""

    __tablename__ = "skills"

    code: Mapped[str] = mapped_column(primary_key=True)
    # None: the part was removed from the content, but its history stays.
    topic_code: Mapped[str | None] = mapped_column(ForeignKey("topics.code"))
    language: Mapped[str]
    level: Mapped[str]
    # The place in the roadmap, inside the level.
    position: Mapped[int]
    title: Mapped[dict[str, Any] | None]

    topic: Mapped[Topic | None] = relationship()


class Exercise(Base):
    __tablename__ = "exercises"

    id: Mapped[str] = mapped_column(primary_key=True)
    skill_code: Mapped[str] = mapped_column(ForeignKey("skills.code"), index=True)
    position: Mapped[int]
    kind: Mapped[str]
    payload: Mapped[dict[str, Any]]
    # Exercises removed from the content are hidden, so that the history stays complete.
    is_active: Mapped[bool] = mapped_column(default=True)
    # More practice: a topic is finished without it.
    is_extra: Mapped[bool] = mapped_column(default=False)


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


class Story(Base):
    __tablename__ = "stories"

    code: Mapped[str] = mapped_column(primary_key=True)
    language: Mapped[str]
    position: Mapped[int]
    # The validated file of the story, as in Rule.
    payload: Mapped[dict[str, Any]]


class StoryProgress(Base):
    __tablename__ = "story_progress"

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # Stories are loaded again at every start, so there is no foreign key.
    story: Mapped[str] = mapped_column(primary_key=True)
    # How many steps are behind.
    step: Mapped[int]
    # The first time. Reading it again changes only the step.
    completed_at: Mapped[datetime | None]


class LanguageKey(Base):
    """A pattern that opens many words at once, for people who know a particular language."""

    __tablename__ = "language_keys"

    code: Mapped[str] = mapped_column(primary_key=True)
    language: Mapped[str]
    known: Mapped[str]
    position: Mapped[int]
    payload: Mapped[dict[str, Any]]


class FoundKey(Base):
    __tablename__ = "found_keys"

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # Keys are loaded again at every start, so there is no foreign key.
    key: Mapped[str] = mapped_column(primary_key=True)
    found_at: Mapped[datetime]


class TestSession(Base):
    """One try of a mock exam or of a level test. The result is counted from the answers when it is
    read."""

    __tablename__ = "test_sessions"
    __table_args__ = (Index("ix_test_sessions_user_started", "user_id", "started_at"),)
    # pytest takes every class with this name for a test.
    __test__ = False

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # The code of an exam, or of a level: "pl.level.a1".
    exam: Mapped[str]
    # Which mock exam it was. It is content, so there is no foreign key.
    test: Mapped[str]
    started_at: Mapped[datetime]
    # By the code of a part: when it was started and finished, and the answers.
    parts: Mapped[dict[str, Any]]


class WritingDraft(Base):
    """What the user wrote for one prompt. Nobody else reads or scores it."""

    __tablename__ = "writing_drafts"

    user_id: Mapped[UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    # The exam, the part and the id of the prompt. Prompts are content, so there is no foreign key.
    prompt: Mapped[str] = mapped_column(primary_key=True)
    text: Mapped[str]
    # Numbers of the points of the checklist that the user has ticked.
    checked: Mapped[list[int]] = mapped_column(JSONB)
    updated_at: Mapped[datetime]


class ContentReport(Base):
    """A mistake in the content that a user has found."""

    __tablename__ = "content_reports"
    __table_args__ = (
        UniqueConstraint("user_id", "exercise_id", name="uq_content_reports_user_exercise"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    exercise_id: Mapped[str] = mapped_column(ForeignKey("exercises.id"))
    comment: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
