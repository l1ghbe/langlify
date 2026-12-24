import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { api, type Exam, type ExamPracticeData, type ExamTask } from "../api/client";
import { useI18n } from "../i18n";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { Notice } from "./Notice";
import { Prompt, PromptLinks, withDraft } from "./ExamPrompt";
import { ExamQuestions } from "./ExamQuestions";
import { Recording, TaskText } from "./ExamTexts";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

const LISTENING = "listening";

interface TaskProps {
  exam: Exam;
  part: string;
  task: ExamTask;
  /** The address of the next text, or null after the last one. */
  next: string | null;
}

function Task({ exam, part, task, next }: TaskProps) {
  const { t, language } = useI18n();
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
    <div className="exam-work">
      <div className="exam-source">
        {part === LISTENING ? (
          <Recording task={task} isChecked={checked !== undefined} />
        ) : (
          <TaskText task={task} />
        )}
      </div>
      <form className="exam-questions" onSubmit={submit}>
        <ExamQuestions
          questions={task.questions}
          answers={answers}
          onAnswer={(id, answer) => setAnswers({ ...answers, [id]: answer })}
          results={checked}
          disabled={checked !== undefined || check.isPending}
        />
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
    </div>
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
  const queryClient = useQueryClient();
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
      <BackLink href={opened ? path : codePath(exam.code)} title={opened ? title : exam.title} />
      <Title id="screen-title" className="screen-title" text={opened ? opened.title : title} />
      {task ? (
        <Task
          key={task.id}
          exam={exam}
          part={part}
          task={task}
          next={following ? `${path}/${following.id}` : null}
        />
      ) : prompt ? (
        <Prompt
          key={prompt.id}
          id={`${exam.code}-${part}-${prompt.id}`}
          prompt={prompt}
          save={(draft) => api.saveDraft(exam.code, part, prompt.id, draft)}
          onSaved={(draft) =>
            queryClient.setQueriesData<ExamPracticeData>(
              { queryKey: ["exam-part", exam.code, part] },
              (data) => data && { ...data, prompts: withDraft(data.prompts, prompt.id, draft) },
            )
          }
        />
      ) : (
        <>
          <p className="exam-part-name" lang={targetLanguage}>
            {name}
          </p>
          <div className="exam-pair">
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
                <PromptLinks prompts={prompts} path={(id) => `${path}/${id}`} />
              </ol>
            </section>
          </div>
        </>
      )}
    </article>
  );
}
