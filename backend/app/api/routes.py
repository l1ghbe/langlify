"""HTTP routes: translate requests into use cases, and results into JSON."""

from datetime import datetime, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Path, Query
from fastapi.responses import FileResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import BaseLanguageDep, NowDep, SessionDep, SettingsDep, UserDep
from app.api.schemas import (
    AttemptIn,
    AttemptOut,
    CheckpointOut,
    ComparisonOut,
    ExamAnswerOut,
    ExamAnswersIn,
    ExamDraft,
    ExamOut,
    ExamPageOut,
    ExampleOut,
    ExamPracticeOut,
    ExamTestOut,
    ExerciseOut,
    FoundKeyOut,
    GlossaryWordOut,
    HomeOut,
    HookOut,
    KeyGuessIn,
    KeyGuessOut,
    KeyOut,
    KeysProgressOut,
    LanguageOut,
    LanguagePageOut,
    LanguagePlanOut,
    LetterPageOut,
    LevelAnswersIn,
    LevelOut,
    LevelPageOut,
    MeOut,
    MeUpdate,
    NextTopicOut,
    PartOut,
    PlanTopicOut,
    ReportIn,
    RuleOut,
    SectionOut,
    SkillOut,
    StageOut,
    StoryAnswerIn,
    StoryAnswerOut,
    StoryCardOut,
    StoryOut,
    StoryStepIn,
    TensesOut,
    TestAnswersIn,
    TopicOut,
    WordListOut,
)
from app.config import get_settings
from app.content import (
    BaseLanguage,
    ChoiceExercise,
    ExamPrompt,
    LetterPage,
    SentenceExercise,
    WordPage,
    glossary_of,
    letters_of,
    read_exercise,
)
from app.db.models import Exercise, Topic, User
from app.domain.schedule import days_until
from app.services.exams import (
    WrongGoalError,
    find_task,
    practice_scope,
    read_drafts,
    read_exam,
    read_practice,
    save_draft,
    set_goal,
)
from app.services.home import (
    LanguagePlan,
    PartProgress,
    is_level,
    read_comparison,
    read_home,
    read_tenses,
)
from app.services.keys import find_key, list_keys
from app.services.languages import (
    UnknownLanguageError,
    learn_language,
    list_languages,
    read_language,
)
from app.services.levels import finish_level_test, level_scope, read_level
from app.services.mock_exam import (
    WrongMomentError,
    drop_test,
    read_test,
    save_answers,
    start_part,
)
from app.services.practice import (
    REVIEW_SIZE,
    PracticeItem,
    answer_exercise,
    list_due,
    list_practice,
)
from app.services.reports import report_mistake
from app.services.rules import read_page
from app.services.stories import answer_step, list_stories, read_story, save_step
from app.speech import has_recordings, recording

router = APIRouter(prefix="/api")


@router.get("/health")
def health(session: SessionDep) -> dict[str, str]:
    session.execute(text("select 1"))
    return {"status": "ok"}


@router.get("/me")
def read_me(user: UserDep, settings: SettingsDep) -> MeOut:
    return MeOut.of(user, settings.product_name)


@router.patch("/me")
def update_me(
    changes: MeUpdate, session: SessionDep, user: UserDep, settings: SettingsDep
) -> MeOut:
    if changes.language is not None and changes.language != user.target_language:
        raise HTTPException(status_code=409, detail="another_language")
    if changes.target_language is not None:
        try:
            learn_language(session, user, changes.target_language)
        except UnknownLanguageError as error:
            raise HTTPException(status_code=422, detail="Unknown language") from error
    if changes.level is not None and not is_level(session, user, changes.level):
        raise HTTPException(status_code=422, detail="Unknown level")
    sent = changes.model_fields_set
    if sent & {"exam", "exam_date"}:
        exam = changes.exam if "exam" in sent else user.exam
        # The date stays only while the exam stays.
        kept = user.exam_date if exam == user.exam else None
        day = changes.exam_date if "exam_date" in sent else kept
        try:
            set_goal(session, user, exam, day)
        except WrongGoalError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    if changes.name is not None:
        user.display_name = changes.name
    if changes.base_language is not None:
        user.base_language = changes.base_language
    if "ui_language" in sent:
        user.ui_language = changes.ui_language
    if changes.level is not None:
        user.level = changes.level
    return MeOut.of(user, settings.product_name)


@router.get("/languages")
def read_languages(session: SessionDep) -> list[LanguageOut]:
    """What can be learned here. Open to everybody."""
    return [
        LanguageOut(
            code=item.code,
            name=item.name,
            title=item.title,
            hello=item.hello,
            about=item.about,
            flag=item.page["flag"],
            fact=item.page["fact"],
        )
        for item in list_languages(session)
    ]


@router.get("/languages/{code}")
def read_language_page(
    code: str, session: SessionDep, language: BaseLanguageDep
) -> LanguagePageOut:
    try:
        item = read_language(session, code)
    except UnknownLanguageError as error:
        raise HTTPException(status_code=404, detail="Unknown language") from error
    return LanguagePageOut.of(item, language)


@router.get("/languages/{code}/words")
def read_words(
    code: str, session: SessionDep, language: BaseLanguageDep
) -> dict[str, GlossaryWordOut]:
    """What every form in the phrases means. Empty while a language has no glossary."""
    try:
        read_language(session, code)
    except UnknownLanguageError as error:
        raise HTTPException(status_code=404, detail="Unknown language") from error
    glossary = glossary_of(code)
    if glossary is None:
        return {}
    return {
        form: GlossaryWordOut(meaning=word.in_language(language), base=word.base)
        for form, word in glossary.words.items()
    }


@router.get("/home")
def read_home_screen(
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
    now: NowDep,
    offset: Annotated[int, Query(ge=-14 * 60, le=14 * 60)] = 0,
) -> HomeOut:
    """`offset`: minutes from the user's time to UTC, so that "today" is the user's own."""
    if user.target_language is None:
        raise HTTPException(status_code=409, detail="no_language")
    home = read_home(session, user, user.target_language, now, timedelta(minutes=offset))
    keys = list_keys(session, user)

    def part(item: PartProgress) -> PartOut:
        return PartOut(
            code=item.skill.code,
            level=item.skill.level,
            title=item.skill.title[language] if item.skill.title else None,
            total=item.total,
            answered=item.answered,
            due=item.due,
            more=item.more,
            more_answered=item.more_answered,
        )

    def topic(item: Topic, parts: list[PartProgress]) -> TopicOut:
        example = item.example
        return TopicOut(
            code=item.code,
            name=item.name,
            title=item.title[language],
            example=ExampleOut(text=example["text"], translation=example["translation"][language]),
            parts=[part(item) for item in parts],
            total=sum(item.total for item in parts),
            answered=sum(item.answered for item in parts),
            due=sum(item.due for item in parts),
        )

    def plan(item: LanguagePlan) -> LanguagePlanOut:
        part = item.next_part
        return LanguagePlanOut(
            language=item.language,
            level=item.level,
            done=item.done,
            due=item.due,
            due_now=min(item.due, REVIEW_SIZE),
            due_topics=item.due_topics,
            next_topic=PlanTopicOut(
                topic=part.topic.code,
                name=part.topic.name,
                level=part.skill.level,
                has_parts=item.next_has_parts,
                is_started=item.next_is_started,
                left=part.total - part.answered,
            )
            if part
            else None,
            is_level_done=item.is_level_done,
            is_enough=item.is_enough,
        )

    following = home.next_part
    hook = home.hook
    return HomeOut(
        language=user.target_language,
        letters=letters_of(user.target_language),
        has_glossary=glossary_of(user.target_language) is not None,
        due=home.due,
        due_now=min(home.due, REVIEW_SIZE),
        checkpoint=CheckpointOut(kind=home.checkpoint.kind, level=home.checkpoint.level)
        if home.checkpoint
        else None,
        next_topic=NextTopicOut(
            code=following.skill.code,
            name=following.topic.name,
            is_started=home.next_is_started,
        )
        if following
        else None,
        levels=[
            LevelOut(
                code=level.code,
                title=level.title[language],
                about=level.about[language],
                start=level.start[language],
                stages=[
                    StageOut(title=stage["title"][language], parts=stage["parts"])
                    for stage in level.stages
                ],
                has_page=level.page is not None,
            )
            for level in home.levels
        ],
        exams=[
            ExamOut(
                code=exam.code,
                level=exam.level,
                title=exam.title[language],
                start=exam.start[language],
                practice=[item["part"] for item in exam.page["practice"]],
                tests=[item["id"] for item in exam.page["tests"]],
            )
            for exam in home.exams
        ],
        sections=[
            SectionOut(
                code=section.code,
                title=section.title[language],
                about=section.about[language],
                has_comparison=section.comparison is not None,
                has_sheet=bool(section.comparison and section.comparison.get("sheet")),
                has_tenses=section.tenses is not None,
                topics=[topic(item, parts) for item, parts in topics],
            )
            for section, topics in home.sections
        ],
        stories=[StoryCardOut.of(item, language) for item in list_stories(session, user)],
        keys=KeysProgressOut(found=sum(is_found for _, is_found in keys), total=len(keys)),
        hook=HookOut(
            word=hook[1].word,
            meaning=hook[1].meaning.in_language(language),
            note=hook[1].note.in_language(language),
            code=hook[0].skill.code,
        )
        if hook and hook[1].note
        else None,
        plan=[plan(item) for item in home.plan],
    )


@router.get("/keys")
def read_keys(session: SessionDep, user: UserDep) -> list[KeyOut]:
    return [KeyOut.of(key, is_found) for key, is_found in list_keys(session, user)]


@router.post("/keys/{code}/guess")
def guess_key(
    code: str, sent: KeyGuessIn, session: SessionDep, user: UserDep, now: NowDep
) -> KeyGuessOut:
    key = find_key(session, user, code, now)
    return KeyGuessOut(is_right=sent.answer == key.guess.answer, found=FoundKeyOut.of(key))


@router.get("/stories/{code}")
def read_one_story(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> StoryOut:
    return StoryOut.of(read_story(session, user, code), language)


@router.post("/stories/{code}/steps/{number}/answer")
def answer_in_story(
    code: str,
    number: int,
    sent: StoryAnswerIn,
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
) -> StoryAnswerOut:
    verdict, step = answer_step(session, user, code, number, sent.answer)
    return StoryAnswerOut(verdict=verdict, text=step.text, why=step.why.in_language(language))


@router.put("/stories/{code}/progress", status_code=204)
def save_story_step(
    code: str, sent: StoryStepIn, session: SessionDep, user: UserDep, now: NowDep
) -> None:
    save_step(session, user, code, sent.step, now)


@router.get("/sections/{code}/comparison")
def compare_topics(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> ComparisonOut:
    """One word in every topic of a section."""
    return ComparisonOut.of(read_comparison(session, user, code), language)


@router.get("/sections/{code}/tenses")
def show_tenses(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> TensesOut:
    """A few verbs in all tenses, on one line."""
    return TensesOut.of(read_tenses(session, user, code), language)


def _drafts(
    session: Session, user: User, scope: str, prompts: list[ExamPrompt]
) -> dict[str, ExamDraft]:
    return {
        prompt: ExamDraft(text=draft.text, checked=draft.checked)
        for prompt, draft in read_drafts(session, user, scope, prompts).items()
    }


def _level(session: Session, user: User, code: str, language: BaseLanguage) -> LevelPageOut:
    level, page, latest = read_level(session, user, code)
    drafts = _drafts(session, user, level_scope(level), page.prompts)
    return LevelPageOut.of(level, page, latest, drafts, language)


@router.get("/levels/{code}")
def read_level_page(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> LevelPageOut:
    return _level(session, user, code, language)


@router.put("/levels/{code}/prompts/{prompt}/draft")
def save_level_draft(
    code: str, prompt: str, sent: ExamDraft, session: SessionDep, user: UserDep, now: NowDep
) -> ExamDraft:
    level, page, _ = read_level(session, user, code)
    draft = save_draft(
        session, user, level_scope(level), page.prompts, prompt, sent.text, sent.checked, now
    )
    return ExamDraft(text=draft.text, checked=draft.checked)


@router.post("/levels/{code}/test", status_code=201)
def take_level_test(
    code: str,
    sent: LevelAnswersIn,
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
    now: NowDep,
) -> LevelPageOut:
    finish_level_test(session, user, code, sent.answers, now)
    return _level(session, user, code, language)


@router.get("/exams/{code}")
def read_exam_page(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> ExamPageOut:
    exam, page = read_exam(session, user, code)
    return ExamPageOut.of(exam.title[language], page, language)


def _exercise(item: PracticeItem, language: BaseLanguage) -> ExerciseOut:
    exercise = item.exercise
    task: dict[str, Any] = (
        {"tiles": exercise.tiles, "wrong": exercise.wrong, "hint": exercise.hint}
        if isinstance(exercise, SentenceExercise)
        else {
            "before": exercise.before,
            "after": exercise.after,
            "options": exercise.options,
            "say": exercise.say,
        }
    )
    kind = exercise.kind
    # Nothing to hear in this language yet, and the text is a secret until the answer. The same
    # sentence is put together from its translation.
    if kind == "listen" and not has_recordings(get_settings().content_dir, item.skill.language):
        kind = "order"
    return ExerciseOut(
        **task,
        id=exercise.id,
        skill=item.skill.code,
        topic=item.topic.name,
        kind=kind,
        translation=exercise.translation.in_language(language),
        is_translation_hidden=kind in ("listen", "reply")
        # "Mówię, ___ jestem zmęczony": the translation names the missing word, and here the phrase
        # itself says enough. At A0 and A1 the phrase is not clear without it.
        or (kind == "word" and item.page == "rule" and item.skill.level not in ("A0", "A1")),
        state=item.state,
        page=item.page,
    )


@router.get("/speech/{language}")
def read_speech(
    language: Annotated[str, Path(pattern="^[a-z]{2}$")],
    text: Annotated[str, Query(max_length=2000)],
    settings: SettingsDep,
) -> FileResponse:
    """A recording of a text from the content. 404: nobody has read this text aloud."""
    path = recording(settings.content_dir, language, text)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="No recording")
    return FileResponse(
        path, media_type="audio/mp4", headers={"Cache-Control": "public, max-age=604800"}
    )


@router.get("/exercises/{exercise_id}/speech")
def read_exercise_speech(
    exercise_id: str, session: SessionDep, settings: SettingsDep
) -> FileResponse:
    """What is heard in a "listen" exercise. The page never gets its text before the answer."""
    row = session.get(Exercise, exercise_id)
    if row is None or not row.is_active or row.payload["kind"] != "listen":
        raise HTTPException(status_code=404, detail="Nothing to hear")
    text = read_exercise(row.payload).solution
    return read_speech(row.skill_code.split(".")[0], text, settings)


@router.get("/reviews/due")
def read_due(
    session: SessionDep, user: UserDep, language: BaseLanguageDep, now: NowDep
) -> list[ExerciseOut]:
    return [_exercise(item, language) for item in list_due(session, user, now)]


@router.get("/skills/{code}")
def read_skill(
    code: str,
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
    now: NowDep,
    is_extra: Annotated[bool, Query(alias="more")] = False,
) -> SkillOut:
    skill, topic, items = list_practice(session, user, code, now, is_extra=is_extra)
    return SkillOut(
        code=skill.code,
        level=skill.level,
        title=topic.title[language],
        exercises=[_exercise(item, language) for item in items],
    )


@router.get("/skills/{code}/rule")
def read_skill_page(
    code: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> RuleOut | WordListOut | LetterPageOut:
    page = read_page(session, code)
    if isinstance(page, WordPage):
        return WordListOut.of(page, language)
    if isinstance(page, LetterPage):
        return LetterPageOut.of(page, language)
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
    reason = exercise.reason
    if isinstance(exercise, ChoiceExercise):
        reason = exercise.mistakes.get(body.answer, reason)
    return AttemptOut(
        verdict=result.verdict,
        accepted=exercise.accepted[0],
        solution=exercise.solution,
        reason=reason.in_language(language),
        returns_in_days=days_until(result.returns_at, now) if result.returns_at else None,
    )


@router.post("/reports", status_code=204)
def create_report(body: ReportIn, session: SessionDep, user: UserDep) -> None:
    report_mistake(session, user, body.exercise_id, body.comment)


@router.get("/exams/{code}/parts/{part}")
def read_exam_practice(
    code: str, part: str, session: SessionDep, user: UserDep, language: BaseLanguageDep
) -> ExamPracticeOut:
    description, practice = read_practice(session, user, code, part)
    drafts = _drafts(session, user, practice_scope(practice), practice.prompts)
    return ExamPracticeOut.of(description, practice, drafts, language)


@router.put("/exams/{code}/parts/{part}/prompts/{prompt}/draft")
def save_exam_draft(
    code: str,
    part: str,
    prompt: str,
    sent: ExamDraft,
    session: SessionDep,
    user: UserDep,
    now: NowDep,
) -> ExamDraft:
    _, practice = read_practice(session, user, code, part)
    draft = save_draft(
        session,
        user,
        practice_scope(practice),
        practice.prompts,
        prompt,
        sent.text,
        sent.checked,
        now,
    )
    return ExamDraft(text=draft.text, checked=draft.checked)


@router.post("/exams/{code}/parts/{part}/tasks/{task}/check")
def check_exam_task(
    code: str,
    part: str,
    task: str,
    sent: ExamAnswersIn,
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
) -> list[ExamAnswerOut]:
    """Nothing is saved: this is practice, not a mock test."""
    _, practice = read_practice(session, user, code, part)
    questions = find_task(practice, task).questions
    if set(sent.answers) != {question.id for question in questions}:
        raise HTTPException(status_code=422, detail="Answer every question")
    return [
        ExamAnswerOut.of(question.id, question, sent.answers[question.id], language)
        for question in questions
    ]


def _test(
    session: Session, user: User, code: str, test: str, now: datetime, language: BaseLanguage
) -> ExamTestOut:
    exam, _ = read_exam(session, user, code)
    return ExamTestOut.of(
        exam.title[language], *read_test(session, user, code, test, now), now, language
    )


@router.get("/exams/{code}/tests/{test}")
def read_mock_exam(
    code: str, test: str, session: SessionDep, user: UserDep, language: BaseLanguageDep, now: NowDep
) -> ExamTestOut:
    return _test(session, user, code, test, now, language)


@router.post("/exams/{code}/tests/{test}/parts/{part}/start")
def start_mock_exam_part(
    code: str,
    test: str,
    part: str,
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
    now: NowDep,
) -> ExamTestOut:
    """The first part starts a new try. The server keeps the time, so a reload does not stop it."""
    try:
        start_part(session, user, code, test, part, now)
    except WrongMomentError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    session.flush()
    return _test(session, user, code, test, now, language)


@router.put("/exams/{code}/tests/{test}/parts/{part}/answers")
def save_mock_exam_answers(
    code: str,
    test: str,
    part: str,
    sent: TestAnswersIn,
    session: SessionDep,
    user: UserDep,
    language: BaseLanguageDep,
    now: NowDep,
) -> ExamTestOut:
    try:
        save_answers(session, user, code, test, part, sent.answers, sent.is_finished, now)
    except WrongMomentError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    session.flush()
    return _test(session, user, code, test, now, language)


@router.delete("/exams/{code}/tests/{test}")
def drop_mock_exam(
    code: str, test: str, session: SessionDep, user: UserDep, language: BaseLanguageDep, now: NowDep
) -> ExamTestOut:
    drop_test(session, user, code, test, now)
    session.flush()
    return _test(session, user, code, test, now, language)
