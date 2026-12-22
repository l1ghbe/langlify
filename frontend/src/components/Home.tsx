import { useMemo, useState } from "react";
import type { HomeData, Level, Start } from "../api/client";
import { useI18n } from "../i18n";
import { partPath, type Place, placesByCode } from "../map";
import { Link, TODAY } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { isDone, Progress } from "./Progress";

function Today({ home, places }: { home: HomeData; places: Map<string, Place> }) {
  const { t, plural } = useI18n();
  const language = useTargetLanguage();
  const next = home.next_topic && places.get(home.next_topic.code);
  return (
    <section className="today">
      <h1>{t("today")}</h1>
      <div>
        <p>{home.due ? plural("mistakesDue", home.due) : t(next ? "nothingDue" : "allDone")}</p>
        {home.due > 0 ? (
          <Link className="primary" href={TODAY}>
            {t("repeatMistakes")}
          </Link>
        ) : (
          next && (
            <Link className="primary" href={partPath(next.topic, next.part)}>
              {t(home.next_topic?.is_started ? "continueTopic" : "startTopic")}{" "}
              <span lang={language}>{next.topic.name}</span>
            </Link>
          )
        )}
      </div>
    </section>
  );
}

function Step({ topic, part }: Place) {
  const language = useTargetLanguage();
  const state = !part.total ? "soon" : isDone(part) ? "done" : part.answered ? "started" : "new";
  const content = (
    <>
      <span className={`step-mark step-${state}`} aria-hidden="true" />
      <span className="step-name" lang={language}>
        {topic.name}
      </span>
      <span className="step-question">{part.title ?? topic.title}</span>
      <span className="topic-state">
        <Progress of={part} />
      </span>
    </>
  );
  return (
    <li>
      {part.total ? (
        <Link className="step" href={partPath(topic, part)}>
          {content}
        </Link>
      ) : (
        <div className="step">{content}</div>
      )}
    </li>
  );
}

interface LevelProps {
  level: Level;
  steps: Place[];
  isOpen: boolean;
  onToggle: () => void;
}

function RoadmapLevel({ level, steps, isOpen, onToggle }: LevelProps) {
  const { t } = useI18n();
  const id = `level-${level.code}`;
  return (
    <li className="level">
      <h3>
        <button
          type="button"
          className="level-button"
          aria-expanded={isOpen}
          aria-controls={id}
          onClick={onToggle}
        >
          <span className="level-code">{level.code}</span>
          <span className="level-title">{level.title}</span>
          <span className="level-progress">
            {t("levelProgress", {
              done: steps.filter(({ part }) => isDone(part)).length,
              total: steps.length,
            })}
          </span>
        </button>
      </h3>
      <p className="level-about">{level.about}</p>
      {/* Closed steps stay on the page for the animation, but nobody can reach them. */}
      <div className="level-steps" id={id} data-open={isOpen} inert={!isOpen}>
        <ol className="steps">
          {steps.map((step) => (
            <Step key={step.part.code} {...step} />
          ))}
        </ol>
      </div>
    </li>
  );
}

interface StartProps {
  home: HomeData;
  isFirst: boolean;
  onStart: (start: Start) => void;
}

/** A level says where the user is, an exam says where they are going. */
function StartQuestion({ home, isFirst, onStart }: StartProps) {
  const { t } = useI18n();
  return (
    <section className="start" aria-labelledby="start-title">
      <h1 id="start-title" className="screen-title">
        {t(isFirst ? "startTitle" : "startAgainTitle")}
      </h1>
      <p className="screen-about">{t("startAbout")}</p>
      <ul className="start-answers">
        {home.levels.map((level) => (
          <li key={level.code}>
            <button
              type="button"
              className="start-answer"
              onClick={() => onStart({ level: level.code, exam: null })}
            >
              <span className="start-level">{level.code}</span>
              {level.start}
            </button>
          </li>
        ))}
      </ul>
      {home.exams.length > 0 && (
        <div className="start-exam">
          <h2>{t("startExam")}</h2>
          {home.exams.map((exam) => (
            <button
              key={exam.code}
              type="button"
              className="primary"
              onClick={() => onStart({ level: exam.level, exam: exam.code })}
            >
              {exam.start}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

interface HomeProps {
  home: HomeData;
  /** null: the first visit. */
  level: string | null;
  exam: string | null;
  onStart: (start: Start) => void;
}

/** What to do today, and the whole way from the first letters. */
export function Home({ home, level, exam, onStart }: HomeProps) {
  const { t } = useI18n();
  const places = useMemo(() => placesByCode(home), [home]);
  const [isChoosing, setIsChoosing] = useState(false);
  // Only what the user has opened or closed. Everything else follows the chosen level.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const goal = home.exams.find((item) => item.code === exam);

  if (level === null || isChoosing) {
    return (
      <StartQuestion
        home={home}
        isFirst={level === null}
        onStart={(start) => {
          setIsChoosing(false);
          setToggled({});
          onStart(start);
        }}
      />
    );
  }

  return (
    <div className="home">
      <Today home={home} places={places} />
      <section aria-labelledby="roadmap">
        <div className="roadmap-head">
          <div>
            <h2 id="roadmap">{t("roadmap")}</h2>
            {goal && (
              <p className="goal">
                {t("goal")} <strong>{goal.title}</strong>
              </p>
            )}
          </div>
          <button type="button" className="quiet" onClick={() => setIsChoosing(true)}>
            {t("changeLevel")}
          </button>
        </div>
        <ol className="roadmap">
          {home.levels.map((item) => {
            // The chosen level may have nothing written yet, so the next topic is shown as well.
            const hasNext = home.next_topic !== null && item.parts.includes(home.next_topic.code);
            const isOpen = toggled[item.code] ?? (item.code === level || hasNext);
            return (
              <RoadmapLevel
                key={item.code}
                level={item}
                steps={item.parts.flatMap((code) => places.get(code) ?? [])}
                isOpen={isOpen}
                onToggle={() => setToggled({ ...toggled, [item.code]: !isOpen })}
              />
            );
          })}
        </ol>
      </section>
    </div>
  );
}
