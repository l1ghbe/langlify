import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { api, type Exam, type ExamTask } from "../api/client";
import { useI18n } from "../i18n";
import { codePath, Link } from "../router";
import { useSpeech } from "../speech";
import { useTargetLanguage } from "../targetLanguage";
import { Notice } from "./Notice";
import { Prompt } from "./ExamPrompt";
import { HomeSkeleton } from "./Skeleton";

const LISTENING = "listening";
const SLOW = 0.75;

function TaskText({ task }: { task: ExamTask }) {
  const language = useTargetLanguage();
  return (
    <div className="exam-text" lang={language}>
      {task.lines.map((line) => (
        <p key={line.text}>
          {line.speaker && <strong>{line.speaker}: </strong>}
          {line.text}
        </p>
      ))}
    </div>
  );
}

/** The text stays hidden until the answers are checked, unless there is no voice to read it. */
function Recording({ task, isChecked }: { task: ExamTask; isChecked: boolean }) {
  const { t } = useI18n();
  const { hasVoice, isPlaying, play, stop } = useSpeech(useTargetLanguage() ?? "", task.lines);
  return (
    <>
      {hasVoice ? (
        <div className="exam-player">
          {isPlaying ? (
            <button type="button" className="primary" onClick={stop}>
              {t("stop")}
            </button>
          ) : (
            <>
              <button type="button" className="primary" onClick={() => play(1)}>
                {t("listen")}
              </button>
              <button type="button" className="secondary" onClick={() => play(SLOW)}>
                {t("listenSlowly")}
              </button>
            </>
          )}
        </div>
      ) : (
        <p className="exam-notice">{t("noVoice")}</p>
      )}
      {(isChecked || !hasVoice) && <TaskText task={task} />}
    </>
  );
}

interface TaskProps {
  exam: Exam;
  part: string;
  task: ExamTask;
  /** The address of the next text, or null after the last one. */
  next: string | null;
}

function Task({ exam, part, task, next }: TaskProps) {
  const { t, language } = useI18n();
  const targetLanguage = useTargetLanguage();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const check = useMutation({
    mutationFn: () => api.checkExamTask(exam.code, part, task.id, answers),
  });
  // Explanations follow the language of the interface, as everywhere.
  const results = useQuery({
    queryKey: ["exam-check", exam.code, part, task.id, answers, language],
    queryFn: () => api.checkExamTask(exam.code, part, task.id, answers),
    enabled: check.isSuccess,
    initialData: check.data,
    placeholderData: keepPreviousData,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const checked = check.isSuccess ? results.data : undefined;
  const isComplete = task.questions.every((question) => question.id in answers);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isComplete) check.mutate();
  };

  return (
    <>
      {part === LISTENING ? (
        <Recording task={task} isChecked={checked !== undefined} />
      ) : (
        <TaskText task={task} />
      )}
      <form className="exam-questions" onSubmit={submit}>
        {task.questions.map((question) => {
          const result = checked?.find((item) => item.id === question.id);
          return (
            <fieldset key={question.id} disabled={checked !== undefined || check.isPending}>
              <legend lang={targetLanguage}>{question.text}</legend>
              {question.options.map((option) => (
                <label
                  key={option}
                  lang={targetLanguage}
                  className="exam-option"
                  data-result={
                    !result
                      ? undefined
                      : option === result.answer
                        ? "right"
                        : option === answers[question.id]
                          ? "wrong"
                          : undefined
                  }
                >
                  <input
                    type="radio"
                    name={question.id}
                    checked={answers[question.id] === option}
                    onChange={() => setAnswers({ ...answers, [question.id]: option })}
                  />
                  {option}
                </label>
              ))}
              {result && (
                <p className="exam-why">
                  <strong>{t(result.is_right ? "correct" : "examWrong")}</strong> {result.why}
                </p>
              )}
            </fieldset>
          );
        })}
        <div aria-live="polite">
          {check.isError && <p>{t("examCheckFailed")}</p>}
          {checked && (
            <h2>
              {t("examScore", {
                right: checked.filter((item) => item.is_right).length,
                total: checked.length,
              })}
            </h2>
          )}
        </div>
        {checked ? (
          <div className="exam-player">
            <Link className="primary" href={next ?? `${codePath(exam.code)}/${part}`}>
              {t(next ? "examNextText" : "examAllTexts")}
            </Link>
          </div>
        ) : (
          <button type="submit" className="primary" disabled={!isComplete || check.isPending}>
            {t(isComplete ? "examCheck" : "examAnswerAll")}
          </button>
        )}
      </form>
    </>
  );
}

interface Props {
  exam: Exam;
  part: string;
  /** null: the list of texts. */
  taskId: string | null;
}

/** One part of an exam: how to approach it, and our own texts with questions. */
export function ExamPractice({ exam, part, taskId }: Props) {
  const { t, language } = useI18n();
  const targetLanguage = useTargetLanguage();
  const query = useQuery({
    queryKey: ["exam-part", exam.code, part, language],
    queryFn: () => api.examPractice(exam.code, part),
    placeholderData: keepPreviousData,
  });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;

  const { title, name, how, tasks, prompts } = query.data;
  const path = `${codePath(exam.code)}/${part}`;
  const index = tasks.findIndex((task) => task.id === taskId);
  const task = tasks[index];
  const following = tasks[index + 1];
  const prompt = prompts.find((item) => item.id === taskId);
  const opened = task ?? prompt;

  return (
    <article className="map exam" aria-labelledby="screen-title">
      <Link className="exam-back" href={opened ? path : codePath(exam.code)}>
        ← {opened ? title : exam.title}
      </Link>
      <h1 id="screen-title" className="screen-title">
        {opened ? opened.title : title}
      </h1>
      {task ? (
        <Task
          key={task.id}
          exam={exam}
          part={part}
          task={task}
          next={following ? `${path}/${following.id}` : null}
        />
      ) : prompt ? (
        <Prompt key={prompt.id} exam={exam} part={part} prompt={prompt} />
      ) : (
        <>
          <p className="exam-part-name" lang={targetLanguage}>
            {name}
          </p>
          <section>
            <h2>{t("examHow")}</h2>
            <ul className="exam-how">
              {how.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            {part === LISTENING && <p className="exam-notice">{t("voiceAbout")}</p>}
          </section>
          <section>
            <h2>{t(prompts.length ? "examTasks" : "examTexts")}</h2>
            <p>{t(prompts.length ? "examTasksAbout" : "examTextsAbout")}</p>
            <ol className="exam-tasks">
              {tasks.map((item) => (
                <li key={item.id}>
                  <Link className="exam-task" href={`${path}/${item.id}`}>
                    {item.title}
                    <span>{t("examQuestions", { count: item.questions.length })}</span>
                  </Link>
                </li>
              ))}
              {prompts.map((item) => (
                <li key={item.id}>
                  <Link className="exam-task" href={`${path}/${item.id}`}>
                    {item.title}
                    <span>{t(item.draft.text ? "draftStarted" : "examMinutes", { count: item.minutes })}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </article>
  );
}
