import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api, type Exam, type ExamTask, type ExamTest as Test, type TestPart } from "../api/client";
import { formatDates } from "../dates";
import { useI18n } from "../i18n";
import { testPath } from "../map";
import { codePath, Link } from "../router";
import { BackLink } from "./BackLink";
import { ExamQuestions } from "./ExamQuestions";
import { Recording, TaskText } from "./ExamTexts";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

const LISTENING = "listening";
const PLAYS = 2;
const SAVE_AFTER = 600;
const HURRY = 60;

type Answers = Record<string, string>;

/** Answers are kept for the whole part. A task knows only the ids of its own questions. */
function ofTask(task: ExamTask, answers: Answers): Answers {
  const start = `${task.id}/`;
  return Object.fromEntries(
    Object.entries(answers)
      .filter(([key]) => key.startsWith(start))
      .map(([key, answer]) => [key.slice(start.length), answer]),
  );
}

/** Seconds until the end of the part. The server decides when it is; the device only counts. */
function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    // A background tab is slowed down, so the time comes from the clock, not from the ticks.
    const end = Date.now() + seconds * 1000;
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250);
    return () => clearInterval(id);
    // Every save brings a newer number. The first one is enough, and the clock does not jump.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return left;
}

interface RunningProps {
  exam: Exam;
  test: string;
  part: TestPart;
  onChange: (test: Test) => void;
}

function RunningPart({ exam, test: testId, part, onChange }: RunningProps) {
  const { t } = useI18n();
  const [answers, setAnswers] = useState(part.answers);
  const [plays, setPlays] = useState<Record<string, number>>({});
  const left = useCountdown(part.seconds_left ?? 0);
  const queryClient = useQueryClient();
  const latest = useRef(answers);
  const isClosed = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const save = useMutation({
    // One after another: older answers must not arrive last.
    scope: { id: `test-${exam.code}-${testId}` },
    mutationFn: (isFinished: boolean) =>
      api.saveTestAnswers(exam.code, testId, part.code, {
        answers: latest.current,
        is_finished: isFinished,
      }),
    onSuccess: (test, isFinished) => {
      if (!isFinished) return;
      isClosed.current = true;
      onChange(test);
    },
    // The server may have closed this part already, for example while the device was asleep.
    onError: () => queryClient.invalidateQueries({ queryKey: ["exam-test", exam.code, testId] }),
  });

  const answer = (key: string, value: string) => {
    latest.current = { ...latest.current, [key]: value };
    setAnswers(latest.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save.mutate(false), SAVE_AFTER);
  };
  const finish = () => {
    clearTimeout(timer.current);
    save.mutate(true);
  };
  const isOver = left === 0;
  const latestFinish = useRef(finish);
  useEffect(() => {
    latestFinish.current = finish;
  });
  useEffect(() => {
    if (isOver) latestFinish.current();
  }, [isOver]);
  // An answer given just before the screen was closed.
  useEffect(
    () => {
      const saveNow = () => {
        clearTimeout(timer.current);
        if (!isClosed.current && latest.current !== part.answers)
          void api
            .saveTestAnswers(
              exam.code,
              testId,
              part.code,
              { answers: latest.current, is_finished: false },
              true,
            )
            .catch(() => {});
      };
      // A reload does not unmount the screen.
      window.addEventListener("pagehide", saveNow);
      return () => {
        window.removeEventListener("pagehide", saveNow);
        saveNow();
      };
    },
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const answered = Object.values(answers).filter((value) => value.trim()).length;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <>
      <div className="test-bar">
        <span className="test-time" role="timer" data-hurry={left <= HURRY}>
          {clock}
        </span>
        <span>{t("testAnswered", { count: answered, total: part.questions })}</span>
      </div>
      {part.tasks.map((task) => (
        <section key={task.id} className="test-task">
          <h2>{task.title}</h2>
          <div className="exam-work">
            <div className="exam-source">
              {part.code === LISTENING ? (
                <Recording
                  task={task}
                  isChecked={false}
                  playsLeft={PLAYS - (plays[task.id] ?? 0)}
                  onPlay={() => setPlays({ ...plays, [task.id]: (plays[task.id] ?? 0) + 1 })}
                />
              ) : (
                <TaskText task={task} />
              )}
            </div>
            <div className="exam-questions">
              <ExamQuestions
                name={`${task.id}/`}
                questions={task.questions}
                answers={ofTask(task, answers)}
                onAnswer={(id, value) => answer(`${task.id}/${id}`, value)}
                disabled={isOver}
              />
            </div>
          </div>
        </section>
      ))}
      {save.isError && (
        <p className="exam-notice" role="alert">
          {t("testNotSaved")}
        </p>
      )}
      <div className="exam-player">
        <button
          type="button"
          className="primary"
          onClick={finish}
          disabled={save.isPending && (isOver || save.variables)}
        >
          {t(answered < part.questions ? "testFinishEarly" : "testFinish")}
        </button>
      </div>
    </>
  );
}

function Review({ part, passPercent }: { part: TestPart; passPercent: number }) {
  const { t } = useI18n();
  const right = part.right ?? 0;
  const isEnough = right * 100 >= part.questions * passPercent;
  return (
    <li className="test-result">
      <details>
        <summary>
          <span className="test-score">
            {right}
            <small>/{part.questions}</small>
          </span>
          <span className="test-part-title">{part.title}</span>
          <span>{t(isEnough ? "testEnough" : "testNotEnough", { percent: passPercent })}</span>
        </summary>
        {part.tasks.map((task) => (
          <section key={task.id} className="test-task">
            <h3>{task.title}</h3>
            <div className="exam-work">
              <div className="exam-source">
                <TaskText task={task} />
              </div>
              <div className="exam-questions">
                <ExamQuestions
                  name={`${part.code}/${task.id}/`}
                  questions={task.questions}
                  answers={ofTask(task, part.answers)}
                  onAnswer={() => {}}
                  results={part.results
                    .filter((item) => item.id.startsWith(`${task.id}/`))
                    .map((item) => ({ ...item, id: item.id.slice(task.id.length + 1) }))}
                  disabled
                />
              </div>
            </div>
          </section>
        ))}
      </details>
    </li>
  );
}

/** A mock exam: parts in their order, each with its own time, and one result at the end. */
export function ExamTest({ exam, test: testId }: { exam: Exam; test: string }) {
  const { t, language } = useI18n();
  const queryClient = useQueryClient();
  const queryKey = ["exam-test", exam.code, testId, language];
  const query = useQuery({
    queryKey,
    queryFn: () => api.examTest(exam.code, testId),
    placeholderData: keepPreviousData,
    // The time goes on while the screen is closed.
    gcTime: 0,
  });
  const show = (test: Test) => {
    queryClient.setQueryData(queryKey, test);
    window.scrollTo(0, 0);
  };
  const start = useMutation({
    mutationFn: (part: string) => api.startTestPart(exam.code, testId, part),
    onSuccess: show,
  });
  const drop = useMutation({ mutationFn: () => api.dropTest(exam.code, testId), onSuccess: show });
  if (query.isError && !query.data)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;

  const test = query.data;
  const running = test.parts.find((part) => part.state === "running");
  const next = test.parts.find((part) => part.state === "waiting");
  const first = test.parts[0];
  const total = test.parts.reduce((sum, part) => sum + part.minutes, 0);
  const self = exam.practice.filter((code) => !test.parts.some((part) => part.code === code));
  const other = exam.tests.find((id) => id !== testId);
  const failed = start.isError || drop.isError;

  return (
    <article className="map exam" aria-labelledby="screen-title">
      {!running && <BackLink href={codePath(exam.code)} title={exam.title} />}
      <Title
        id="screen-title"
        className="screen-title"
        text={running ? running.title : `${t(test.is_finished ? "testResult" : "test")}${exam.tests.length > 1 ? ` ${exam.tests.indexOf(testId) + 1}` : ""}`}
      />
      {running ? (
        <RunningPart
          key={running.code}
          exam={exam}
          test={testId}
          part={running}
          onChange={(changed) => show(changed)}
        />
      ) : test.is_finished ? (
        <>
          <p className="screen-about">{t("testResultAbout")}</p>
          <ol className="test-results">
            {test.parts.map((part) => (
              <Review key={part.code} part={part} passPercent={test.pass_percent} />
            ))}
          </ol>
          {self.length > 0 && (
            <section>
              <h2>{t("testSelf")}</h2>
              <p>{t("testSelfAbout")}</p>
              <div className="exam-player">
                {self.map((code) => (
                  <Link key={code} className="secondary" href={`${codePath(exam.code)}/${code}`}>
                    {t(code === "writing" ? "testWriting" : "testSpeaking")}
                  </Link>
                ))}
              </div>
            </section>
          )}
          {test.earlier.length > 0 && (
            <section>
              <h2>{t("testEarlier")}</h2>
              <ul className="test-earlier">
                {test.earlier.map((item) => (
                  <li key={item.started_at}>
                    <strong>{formatDates(language, item.started_at.slice(0, 10))}</strong>
                    {test.parts
                      .map((part) => `${part.title} ${item.right[part.code]}/${part.questions}`)
                      .join(", ")}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <p>{t("testAgainAbout")}</p>
            <div className="exam-player">
              <button
                type="button"
                className="primary"
                disabled={start.isPending}
                onClick={() => first && start.mutate(first.code)}
              >
                {t("testAgain")}
              </button>
              {other && (
                <Link className="secondary" href={testPath(exam, other)}>
                  {t("testVariant", { count: exam.tests.indexOf(other) + 1 })}
                </Link>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <p className="screen-about">{t(test.is_full ? "testIntroFull" : "testIntro", { count: total })}</p>
          <ol className="test-parts">
            {test.parts.map((part) => (
              <li key={part.code} data-state={part.state} data-next={part === next}>
                <span className="test-part-title">{part.title}</span>
                <span>
                  {part.state === "done"
                    ? t("testPartDone")
                    : `${t("examMinutes", { count: part.minutes })}, ${t("examQuestions", { count: part.questions }).toLowerCase()}`}
                </span>
              </li>
            ))}
          </ol>
          <ul className="exam-how">
            <li>{t("testRuleTime")}</li>
            <li>{t("testRuleListen", { count: PLAYS })}</li>
            <li>{t("testRuleResult")}</li>
          </ul>
          <div className="exam-player">
            {next && (
              <button
                type="button"
                className="primary"
                disabled={start.isPending}
                onClick={() => start.mutate(next.code)}
              >
                {t("testStart")} {next.title.toLowerCase()}
              </button>
            )}
            {test.is_started && (
              <button
                type="button"
                className="secondary"
                disabled={drop.isPending}
                onClick={() => drop.mutate()}
              >
                {t("testDrop")}
              </button>
            )}
          </div>
        </>
      )}
      {failed && (
        <p className="exam-notice" role="alert">
          {t("loadFailed")}
        </p>
      )}
    </article>
  );
}
