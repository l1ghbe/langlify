import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  api,
  type HomeData,
  type Level,
  type LevelAnswers,
  type LevelArea,
  type LevelPage,
  type LevelTry,
} from "../api/client";
import { useI18n } from "../i18n";
import { levelPath, topicsOf } from "../map";
import { codePath } from "../router";
import { BackLink } from "./BackLink";
import { ExamQuestions } from "./ExamQuestions";
import { Recording, TaskText } from "./ExamTexts";
import { useLevel } from "./LevelScreen";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Step } from "./Step";
import { Title } from "./Title";

/** From here a mistake is an accident, not a gap. Our own measure, not an official one. */
const GOOD_PERCENT = 80;

interface Draft {
  place: number;
  answers: LevelAnswers;
}

/** A reload in the middle of a test must not lose the answers. */
function useDraft(key: string) {
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) return JSON.parse(saved) as Draft;
    } catch {
      // No storage or an old shape: start from the beginning.
    }
    return { place: 0, answers: {} };
  });
  const save = (next: Draft | null) => {
    setDraft(next ?? { place: 0, answers: {} });
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key);
    } catch {
      // It still works, only without this protection.
    }
  };
  return [draft, save] as const;
}

interface AreaProps {
  area: LevelArea;
  answers: Record<string, string>;
  onAnswer?: (key: string, answer: string) => void;
  result?: LevelTry["areas"][number];
}

function Area({ area, answers, onAnswer, result }: AreaProps) {
  return area.tasks.map((task) => {
    const start = `${task.id}/`;
    const own = Object.fromEntries(
      task.questions.map((item) => [item.id, answers[start + item.id] ?? ""]),
    );
    return (
      <section key={task.id} className="test-task">
        <h3>{task.title}</h3>
        <div className={task.lines.length ? "exam-work" : undefined}>
          {task.lines.length > 0 && (
            <div className="exam-source">
              {area.is_heard ? (
                <Recording task={task} isChecked={result !== undefined} />
              ) : (
                <TaskText task={task} />
              )}
            </div>
          )}
          <div className={`exam-questions${task.lines.length ? "" : " exam-questions-only"}`}>
            <ExamQuestions
              name={`${area.code}/${start}`}
              questions={task.questions}
              answers={own}
              onAnswer={(id, answer) => onAnswer?.(start + id, answer)}
              results={result?.results
                .filter((item) => item.id.startsWith(start))
                .map((item) => ({ ...item, id: item.id.slice(start.length) }))}
              disabled={result !== undefined}
            />
          </div>
        </div>
      </section>
    );
  });
}

interface ResultProps {
  page: LevelPage;
  latest: LevelTry;
  home: HomeData;
  onAgain: () => void;
}

function Result({ page, latest, home, onAgain }: ResultProps) {
  const { t } = useI18n();
  const topics = new Map(topicsOf(home).map((topic) => [topic.code, topic]));
  const areas = page.areas.map((area) => {
    const result = latest.areas.find((item) => item.code === area.code);
    return { area, result, percent: ((result?.right ?? 0) * 100) / area.questions };
  });
  const lowest = Math.min(...areas.map((item) => item.percent));
  const verdict =
    lowest >= GOOD_PERCENT
      ? "levelVerdictGood"
      : lowest >= page.pass_percent
        ? "levelVerdictEnough"
        : "levelVerdictNotYet";
  return (
    <>
      <p className="screen-about">{t(verdict, { level: page.code })}</p>
      <ol className="test-results">
        {areas.map(({ area, result, percent }) => (
          <li key={area.code} className="test-result">
            <details>
              <summary>
                <span className="test-score">
                  {result?.right ?? 0}
                  <small>/{area.questions}</small>
                </span>
                <span className="test-part-title">{area.title}</span>
                <span>
                  {t(
                    percent >= GOOD_PERCENT
                      ? "levelAreaGood"
                      : percent >= page.pass_percent
                        ? "levelAreaEnough"
                        : "levelAreaNotYet",
                  )}
                </span>
              </summary>
              <Area area={area} answers={result?.answers ?? {}} result={result} />
            </details>
          </li>
        ))}
      </ol>
      {latest.to_repeat.length > 0 && (
        <section>
          <h2>{t("levelRepeat")}</h2>
          <ul className="steps">
            {latest.to_repeat.flatMap((code) => {
              const topic = topics.get(code);
              return topic ? (
                <Step
                  key={code}
                  name={topic.name}
                  question={topic.title}
                  counts={topic}
                  href={topic.total ? codePath(code) : null}
                />
              ) : (
                []
              );
            })}
          </ul>
        </section>
      )}
      <section>
        <h2>{t("levelHonestTitle")}</h2>
        <p>{t("levelHonest", { percent: page.pass_percent })}</p>
        <div className="exam-player">
          <button type="button" className="primary" onClick={onAgain}>
            {t("testAgain")}
          </button>
        </div>
      </section>
    </>
  );
}

/** Parts one after another without a clock, and one result at the end. */
export function LevelTest({ level, home }: { level: Level; home: HomeData }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { queryKey, query } = useLevel(level);
  const [draft, setDraft] = useDraft(`level-test.${home.language}.${level.code}`);
  const [isAgain, setIsAgain] = useState(false);
  const finish = useMutation({
    mutationFn: () => api.takeLevelTest(level.code, draft.answers),
    onSuccess: (page) => {
      queryClient.setQueryData(queryKey, page);
      setDraft(null);
      setIsAgain(false);
      window.scrollTo(0, 0);
    },
  });
  if (query.isError && !query.data)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;

  const page = query.data;
  const isStarted = isAgain || Object.keys(draft.answers).length > 0;
  const place = Math.min(draft.place, page.areas.length - 1);
  const area = page.areas[place];
  if (!area) return <Notice title={t("notFoundTitle")} text={t("notFound")} />;
  const answers = draft.answers[area.code] ?? {};
  const answered = Object.values(answers).filter((value) => value.trim()).length;
  const isLast = place === page.areas.length - 1;
  const goTo = (next: number) => {
    setDraft({ ...draft, place: next });
    window.scrollTo(0, 0);
  };
  const showsResult = page.latest !== null && !isStarted;

  return (
    <article className="map exam" aria-labelledby="screen-title">
      <BackLink href={levelPath(home, level)} title={`${page.code}. ${page.title}`} />
      <Title
        key={showsResult ? "result" : area.code}
        id="screen-title"
        className="screen-title"
        text={showsResult ? t("testResult") : area.title}
      />
      {showsResult && page.latest ? (
        <Result
          page={page}
          latest={page.latest}
          home={home}
          onAgain={() => {
            setIsAgain(true);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <>
          <div className="test-bar level-bar">
            <span>{t("levelPart", { count: place + 1, total: page.areas.length })}</span>
            <span>{t("testAnswered", { count: answered, total: area.questions })}</span>
          </div>
          <Area
            key={area.code}
            area={area}
            answers={answers}
            onAnswer={(key, answer) =>
              setDraft({
                ...draft,
                answers: { ...draft.answers, [area.code]: { ...answers, [key]: answer } },
              })
            }
          />
          {finish.isError && (
            <p className="exam-notice" role="alert">
              {t("examCheckFailed")}
            </p>
          )}
          <div className="exam-player">
            <button
              type="button"
              className="primary"
              disabled={finish.isPending}
              onClick={() => (isLast ? finish.mutate() : goTo(place + 1))}
            >
              {t(isLast ? "levelFinish" : "levelNext")}
            </button>
            {place > 0 && (
              <button type="button" className="secondary" onClick={() => goTo(place - 1)}>
                {t("levelPrevious")}
              </button>
            )}
          </div>
          {answered < area.questions && <p className="exam-checked">{t("levelSkip")}</p>}
        </>
      )}
    </article>
  );
}
