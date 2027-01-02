import { type CSSProperties, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { HomeData, Me, Start } from "../api/client";
import { daysLeft } from "../dates";
import { useI18n } from "../i18n";
import { keysPath, languagePath, levelPath, levelTestPath, nextStory, partPath, type Place, placesByCode, practicePath, testPath } from "../map";
import { flyMarks } from "../motion";
import { useIsPhone } from "../phone";
import { codePath, Link, MINUTE, TODAY } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { Example } from "./Example";
import { Flag } from "./Flag";
import { useLanguages } from "./LanguageChoice";
import { PhoneHome } from "./PhoneHome";
import { isDone } from "./Progress";
import { Step } from "./Step";
import { Title } from "./Title";
import { Week } from "./Week";

/** How many letters the longest line needs, when the title takes about three lines. */
const lettersInLine = (title: string) =>
  Math.max(Math.ceil(title.length / 3), ...title.split(" ").map((word) => word.length));

const CHECKS = {
  test: { title: "checkTest", about: "checkTestAbout", action: "levelStart" },
  again: { title: "checkAgain", about: "checkAgainAbout", action: "checkAgainOpen" },
  exam: { title: "checkExam", about: "checkExamAbout", action: "testOpen" },
  next: { title: "checkNext", about: "checkNextAbout", action: "checkNextStart" },
} as const;

interface CheckpointProps {
  checkpoint: NonNullable<HomeData["checkpoint"]>;
  home: HomeData;
  /** A topic of another level, for somebody who does not want a test now. */
  next: Place | undefined;
  onLevel: (level: string) => void;
}

/** The topics of the level are done. This is a step of the way and not its end. */
function Checkpoint({ checkpoint, home, next, onLevel }: CheckpointProps) {
  const { t } = useI18n();
  const { kind, level: code } = checkpoint;
  const texts = CHECKS[kind];
  const title = t(texts.title, { level: code });
  const level = home.levels.find((item) => item.code === code);
  const exam = home.exams.find((item) => item.level === code && item.tests.length > 0);
  // Nobody is sent back to the alphabet after B1.
  const codes = home.levels.map((item) => item.code);
  const isAhead = next && codes.indexOf(next.part.level) >= codes.indexOf(code);
  const href = kind === "exam" ? exam && testPath(exam) : level && levelTestPath(home, level);
  return (
    <section className="today">
      <div>
        <Title text={title} style={{ "--letters": lettersInLine(title) } as CSSProperties} />
        <p>{t(texts.about, { level: code })}</p>
        {kind === "next" ? (
          <button type="button" className="primary" onClick={() => onLevel(code)}>
            {t(texts.action, { level: code })}
          </button>
        ) : (
          href && (
            <Link className="primary" href={href}>
              {t(texts.action)}
            </Link>
          )
        )}
        {kind !== "next" && isAhead && (
          <Link className="quiet" href={partPath(next.topic, next.part)}>
            {t("checkLater", { name: next.topic.name })}
          </Link>
        )}
      </div>
      <div className="today-side">
        <Week />
      </div>
    </section>
  );
}

/** The next step is the title: it says what to do and not which day it is. */
function Today({ home, places }: { home: HomeData; places: Map<string, Place> }) {
  const { t, plural } = useI18n();
  const language = useTargetLanguage();
  const next = home.next_topic && places.get(home.next_topic.code);
  const title = home.due
    ? plural("topicDue", home.due)
    : next
      ? (next.part.title ?? next.topic.title)
      : t("doneTitle");
  // An empty week tells a new user nothing.
  const hasAnswers = [...places.values()].some(({ part }) => part.answered > 0);
  const isStarted = Boolean(home.next_topic?.is_started);
  const about = home.due
    ? home.due > home.due_now
      ? t("dueParts", { count: home.due_now })
      : t("dueAbout")
    : !next
      ? t("allDone")
      : isStarted
        ? plural("left", next.part.total - next.part.answered)
        : t(hasAnswers ? "nothingDue" : "firstStep");
  return (
    <section className="today">
      <div>
        <Title text={title} style={{ "--letters": lettersInLine(title) } as CSSProperties} />
        {!home.due && next && (
          <p className="today-name" lang={language}>
            {next.topic.name}
          </p>
        )}
        <p>{about}</p>
        {!home.due && next && isStarted && (
          <progress
            className="story-progress today-progress"
            aria-hidden="true"
            value={next.part.answered}
            max={next.part.total}
          />
        )}
        {home.due > 0 ? (
          <Link className="primary" href={TODAY}>
            {t("repeatMistakes")}
          </Link>
        ) : (
          next && (
            <Link
              className="primary"
              // Nobody needs the rule again in the middle of a topic.
              href={(isStarted ? practicePath : partPath)(next.topic, next.part)}
            >
              {t(isStarted ? "continueTopic" : "startTopic")}
            </Link>
          )
        )}
        <div className="today-more">
          {hasAnswers && (home.due > 0 || next) && (
            <Link className="quiet" href={MINUTE}>
              {t("minuteStart")}
            </Link>
          )}
          {home.due > 0 && next && (
            <Link
              className="quiet"
              href={(isStarted ? practicePath : partPath)(next.topic, next.part)}
            >
              {t("orNext", { name: next.topic.name })}
            </Link>
          )}
        </div>
      </div>
      <div className="today-side">
        {!home.due && next && <Example example={next.topic.example} />}
        {hasAnswers && <Week />}
      </div>
    </section>
  );
}

interface StagesProps {
  stages: { title: string; steps: Place[] }[];
  /** The code of the part to take now. */
  next: string | undefined;
}

/** A few steps for one thing to learn to do. One stage is open, and its squares become the marks. */
function Stages({ stages, next }: StagesProps) {
  const { t } = useI18n();
  const withNext = stages.findIndex(({ steps }) => steps.some(({ part }) => part.code === next));
  const [open, setOpen] = useState(Math.max(withNext, 0));
  const list = useRef<HTMLOListElement>(null);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    if (wasOpen.current === open || !list.current) return;
    wasOpen.current = open;
    const item = list.current.children[open];
    if (item) flyMarks([...item.querySelectorAll(".stage-strip i")], [...item.querySelectorAll(".step-mark")]);
  }, [open]);
  return (
    <ol className="stages" ref={list} style={{ "--stages": stages.length } as CSSProperties}>
      {stages.map(({ title, steps }, index) => {
        const done = steps.filter(({ part }) => isDone(part)).length;
        const isOpen = index === open;
        return (
          <li key={title}>
            <button
              type="button"
              className="stage"
              aria-expanded={isOpen}
              onClick={() => setOpen(index)}
            >
              <span className="stage-name">{title}</span>
              <span className="stage-count">
                {t("stageProgress", { done, total: steps.length })}
              </span>
              <span className="stage-strip" aria-hidden="true">
                {steps.map(({ part }) => (
                  <i
                    key={part.code}
                    data-state={isDone(part) ? "done" : part.answered ? "started" : "new"}
                  />
                ))}
              </span>
            </button>
            {isOpen && (
              <ol className="steps">
                {steps.map(({ topic, part }) => (
                  <Step
                    key={part.code}
                    name={topic.name}
                    question={part.title ?? topic.title}
                    counts={part}
                    href={part.total ? partPath(topic, part) : null}
                    isNext={part.code === next}
                  />
                ))}
              </ol>
            )}
          </li>
        );
      })}
    </ol>
  );
}

interface RoadmapProps {
  home: HomeData;
  places: Map<string, Place>;
  /** The level that the user has chosen. */
  level: string;
}

/** One level at a time. The others are one press away, with their progress in sight. */
export function Roadmap({ home, places, level }: RoadmapProps) {
  const { t } = useI18n();
  const [shown, setShown] = useState(level);
  const levels = home.levels.map((item) => {
    const stages = item.stages.map(({ title, parts }) => ({
      title,
      steps: parts.flatMap((code) => places.get(code) ?? []),
    }));
    const steps = stages.flatMap((stage) => stage.steps);
    return { ...item, roadmap: stages, steps, done: steps.filter(({ part }) => isDone(part)).length };
  });
  const open = levels.find((item) => item.code === shown) ?? levels[0];
  if (!open) return null;
  return (
    <>
      <div className="level-picker" role="group" aria-label={t("levels")}>
        {levels.map((item) => (
          <button
            key={item.code}
            type="button"
            className="level-button"
            aria-pressed={item.code === open.code}
            onClick={() => setShown(item.code)}
          >
            <span className="level-code">{item.code}</span>
            <span className="level-count">
              <span aria-hidden="true">
                {item.done}/{item.steps.length}
              </span>
              <span className="visually-hidden">
                {t("levelProgress", { done: item.done, total: item.steps.length })}
              </span>
            </span>
            {item.code === level && <span className="level-mine">{t("levelMine")}</span>}
            <progress aria-hidden="true" value={item.done} max={item.steps.length || 1} />
          </button>
        ))}
      </div>
      <div key={open.code} className="level">
        <h3 className="level-title">{open.title}</h3>
        <p className="level-about">{open.about}</p>
        <Stages stages={open.roadmap} next={home.next_topic?.code} />
        {open.has_page && (
          <Link className="secondary level-open" href={levelPath(home, open)}>
            {t("levelOpen", { level: open.code })}
          </Link>
        )}
      </div>
    </>
  );
}

interface StartProps {
  home: HomeData;
  me: Me;
  onStart: (start: Start) => void;
  /** Leaves everything as it is. There is no such way out on the first visit. */
  onKeep?: () => void;
}

/** A level says where the user is, an exam says where they are going. */
export function StartQuestion({ home, me, onStart, onKeep }: StartProps) {
  const { t } = useI18n();
  const isFirst = me.level === null;
  return (
    <section className="start" aria-labelledby="start-title">
      <Title
        id="start-title"
        className="screen-title"
        text={t(isFirst ? "startTitle" : "startAgainTitle")}
      />
      <p className="screen-about">{t("startAbout")}</p>
      {onKeep && (
        <button type="button" className="quiet start-keep" onClick={onKeep}>
          ← {t("startKeep")}
        </button>
      )}
      <ul className="start-answers">
        {home.levels.map((level) => (
          <li key={level.code}>
            <button
              type="button"
              className="start-answer"
              aria-pressed={isFirst ? undefined : level.code === me.level}
              // Another level is not another goal: the exam and its date stay.
              onClick={() => onStart({ level: level.code, exam: me.exam })}
            >
              <span className="start-level">{level.code}</span>
              {level.start}
            </button>
          </li>
        ))}
      </ul>
      {home.exams.length > 0 && (
        <div className="start-exam">
          <h2>{t(me.exam ? "startGoal" : "startExam")}</h2>
          {home.exams.map((exam) =>
            exam.code === me.exam ? (
              <div key={exam.code} className="start-goal">
                <p>{exam.title}</p>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => onStart({ level: me.level ?? exam.level, exam: null })}
                >
                  {t("startNoGoal")}
                </button>
              </div>
            ) : (
              <button
                key={exam.code}
                type="button"
                className="primary"
                onClick={() => onStart({ level: exam.level, exam: exam.code })}
              >
                {exam.start}
              </button>
            ),
          )}
        </div>
      )}
    </section>
  );
}

interface HomeProps {
  home: HomeData;
  me: Me;
  onStart: (start: Start) => void;
}

/** Patterns to guess. Once they are all found, the shelf is still one press away. */
export function KeysLink({ home }: { home: HomeData }) {
  const { t } = useI18n();
  const { found, total } = home.keys;
  if (!total) return null;
  return (
    <Link className="keys-link" href={keysPath(home)} opens={{ name: t("keys") }}>
      <span className="keys-link-name">{t("keys")}</span>
      <span className="keys-link-about">{t("keysTeaser")}</span>
      <span className="keys-link-count">
        <span aria-hidden="true">
          {found}/{total}
        </span>
        <span className="visually-hidden">{t("keysFound", { found, total })}</span>
      </span>
    </Link>
  );
}

/** The way to the facts about the language. */
export function LanguageLink({ home }: { home: HomeData }) {
  const { t, language } = useI18n();
  const item = useLanguages().data?.find(({ code }) => code === home.language);
  if (!item) return null;
  return (
    <Link
      className="keys-link language-link"
      href={languagePath(home)}
      opens={{ name: item.name, lang: item.code }}
    >
      <span className="keys-link-name">{t("languageAbout")}</span>
      <span className="keys-link-about">{item.fact[language]}</span>
      <Flag flag={item.flag} />
    </Link>
  );
}

/** A story is a reason to come back that is not a duty. */
function StoryLink({ home, level }: { home: HomeData; level: string }) {
  const { t } = useI18n();
  const story = nextStory(home, level);
  if (!story) return null;
  return (
    <Link className="keys-link" href={codePath(story.code)} opens={{ name: story.title }}>
      <span className="keys-link-name story-link-name">{story.title}</span>
      <span className="keys-link-about">{story.about}</span>
      <span className="keys-link-count">
        <span aria-hidden="true">
          {story.step}/{story.total}
        </span>
        <span className="visually-hidden">
          {t("storyStep", { count: story.step, total: story.total })}
        </span>
      </span>
    </Link>
  );
}

/** One word a day that Russian or English helps to remember. */
export function HookLink({ home, places }: { home: HomeData; places: Map<string, Place> }) {
  const language = useTargetLanguage();
  const { hook } = home;
  const place = hook && places.get(hook.code);
  if (!hook || !place) return null;
  return (
    <Link
      className="keys-link hook-link"
      href={partPath(place.topic, place.part)}
      opens={{ name: place.topic.name, lang: language }}
    >
      <span className="keys-link-name" lang={language}>
        {hook.word}
      </span>
      <span className="keys-link-about">
        <b>{hook.meaning}.</b> {hook.note}
      </span>
    </Link>
  );
}

/** What to do today, and the whole way from the first letters. */
export function Home({ home, me, onStart }: HomeProps) {
  const { t, plural } = useI18n();
  const isPhone = useIsPhone();
  // No level: the first visit.
  const { level } = me;
  const places = useMemo(() => placesByCode(home), [home]);
  const [isChoosing, setIsChoosing] = useState(false);
  const choose = () => {
    // The question is shorter than this screen, and has to start from its title.
    document.documentElement.scrollTop = 0;
    setIsChoosing(true);
  };

  const goal = home.exams.find((item) => item.code === me.exam);
  const days = me.exam_date ? daysLeft(me.exam_date) : -1;

  if (level === null || isChoosing) {
    return (
      <StartQuestion
        home={home}
        me={me}
        {...(level !== null && { onKeep: () => setIsChoosing(false) })}
        onStart={(start) => {
          setIsChoosing(false);
          onStart(start);
        }}
      />
    );
  }

  const checkpoint = home.checkpoint && !home.due && (
    <Checkpoint
      key={home.checkpoint.kind + home.checkpoint.level}
      checkpoint={home.checkpoint}
      home={home}
      next={home.next_topic ? places.get(home.next_topic.code) : undefined}
      onLevel={(code) => onStart({ level: code, exam: me.exam })}
    />
  );
  const goalLine = goal && (
    <p className="goal">
      {t("goal")} <Link href={codePath(goal.code)}>{goal.title}</Link>
      {days >= 0 && `, ${plural("daysToExam", days)}`}
    </p>
  );

  if (isPhone) {
    return (
      <PhoneHome
        home={home}
        me={{ ...me, level }}
        places={places}
        checkpoint={checkpoint || null}
        goal={goalLine}
        onChoose={choose}
      />
    );
  }

  return (
    <div className="home">
      {checkpoint || <Today home={home} places={places} />}
      <div className="home-links">
        <StoryLink home={home} level={level} />
        <HookLink home={home} places={places} />
        <KeysLink home={home} />
        <LanguageLink home={home} />
      </div>
      <section aria-labelledby="roadmap">
        <div className="roadmap-head">
          <div>
            <h2 id="roadmap">{t("roadmap")}</h2>
            {goalLine}
          </div>
          <button type="button" className="quiet" onClick={choose}>
            {t("changeLevel")}
          </button>
        </div>
        <Roadmap key={level} home={home} places={places} level={level} />
      </section>
    </div>
  );
}
