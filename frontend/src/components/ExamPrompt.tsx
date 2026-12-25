import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { ExamDraft, ExamPrompt } from "../api/client";
import { useI18n } from "../i18n";
import { Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { ListenButton } from "./ListenButton";

const SAVE_AFTER = 800;

const countWords = (text: string) =>
  text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length ?? 0;

/** Counts down only while it runs. When it is over, nothing is taken away. */
function Timer({ minutes }: { minutes: number }) {
  const { t } = useI18n();
  const [left, setLeft] = useState(minutes * 60);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    // A background tab is slowed down, so the time comes from the clock, not from the ticks.
    const end = Date.now() + left * 1000;
    const id = setInterval(() => {
      const rest = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(rest);
      if (rest === 0) setIsRunning(false);
    }, 250);
    return () => clearInterval(id);
    // `left` is only the starting point of this run.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isRunning]);

  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <section className="prompt-timer">
      <span className="prompt-time" role="timer">
        {clock}
      </span>
      {left > 0 ? (
        <button type="button" className="secondary" onClick={() => setIsRunning(!isRunning)}>
          {t(isRunning ? "timerPause" : left === minutes * 60 ? "timerStart" : "timerContinue")}
        </button>
      ) : (
        <p role="status">{t("timerOver")}</p>
      )}
    </section>
  );
}

interface Props {
  prompt: ExamPrompt;
  /** Unique for every prompt. */
  id: string;
  save: (draft: ExamDraft) => Promise<unknown>;
  /** The draft has arrived, so lists can show it. */
  onSaved: (draft: ExamDraft) => void;
}

/** Saves a little after the last change, and at once when the screen is closed. */
function useDraft({ prompt, id, save: send, onSaved }: Props) {
  const [draft, setDraft] = useState(prompt.draft);
  const unsaved = useRef<ExamDraft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const save = useMutation({
    // One after another: an older text must not arrive last.
    scope: { id: `draft-${id}` },
    mutationFn: send,
    onSuccess: (_, value) => onSaved(value),
  });
  const flush = () => {
    clearTimeout(timer.current);
    if (unsaved.current) save.mutate(unsaved.current);
    unsaved.current = null;
  };
  const latestFlush = useRef(flush);
  useEffect(() => {
    latestFlush.current = flush;
  });
  useEffect(() => {
    const close = () => latestFlush.current();
    // Closing the tab or switching the app on a phone.
    document.addEventListener("visibilitychange", close);
    return () => {
      document.removeEventListener("visibilitychange", close);
      close();
    };
  }, []);

  const change = (value: ExamDraft) => {
    setDraft(value);
    unsaved.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => latestFlush.current(), SAVE_AFTER);
  };
  return { draft, change, flush, save };
}

/** One thing to write or to say. The user compares it with the checklist and the sample. */
export function Prompt(props: Props) {
  const { prompt } = props;
  const { t } = useI18n();
  const targetLanguage = useTargetLanguage();
  const { draft, change, flush, save } = useDraft(props);
  // Nothing is stored for speaking: its ticks belong to this one try.
  const [spoken, setSpoken] = useState<number[]>([]);
  const isWritten = prompt.words !== null;
  const checked = isWritten ? draft.checked : spoken;
  const toggle = (index: number) => {
    const next = checked.includes(index)
      ? checked.filter((item) => item !== index)
      : [...checked, index];
    if (isWritten) change({ ...draft, checked: next });
    else setSpoken(next);
  };

  return (
    <div className="exam-work">
      <div className="exam-source">
        <p className="prompt-task" lang={targetLanguage}>
          {prompt.task}
        </p>
        <section>
          <h2>{t("promptPoints")}</h2>
          <ul className="exam-how" lang={targetLanguage}>
            {prompt.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>
        <section>
          <h2>{t("promptPhrases")}</h2>
          <ul className="prompt-phrases">
            {prompt.phrases.map((phrase) => (
              <li key={phrase.text}>
                <strong lang={targetLanguage}>{phrase.text}</strong>
                {phrase.translation}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="exam-answer">
        <Timer minutes={prompt.minutes} />
        {prompt.words !== null && (
          <section>
            <h2 id="prompt-text">{t("promptText")}</h2>
            <textarea
              className="prompt-text"
              aria-labelledby="prompt-text"
              aria-describedby="prompt-count"
              lang={targetLanguage}
              spellCheck={false}
              maxLength={10_000}
              value={draft.text}
              onChange={(event) => change({ ...draft, text: event.target.value })}
              onBlur={flush}
            />
            <p className="prompt-count">
              <span id="prompt-count">
                {t("promptWords", { count: countWords(draft.text), goal: prompt.words })}
              </span>
              <span role="status">
                {save.isError ? t("draftFailed") : save.isSuccess ? t("draftSaved") : ""}
              </span>
            </p>
            <p>{t("promptWordsAbout")}</p>
          </section>
        )}
        <section>
          <h2>{t("promptCheck")}</h2>
          {prompt.checklist.map((text, index) => (
            <label key={text} className="prompt-check">
              <input
                type="checkbox"
                checked={checked.includes(index)}
                onChange={() => toggle(index)}
              />
              {text}
            </label>
          ))}
        </section>
        <section>
          <details className="prompt-sample">
            <summary>{t("promptSample")}</summary>
            <p>{t("promptSampleAbout")}</p>
            <div className="exam-text" lang={targetLanguage}>
              {prompt.sample.map((text) => (
                <div key={text} className={isWritten ? undefined : "prompt-said"}>
                  <p>{text}</p>
                  {!isWritten && <ListenButton text={text} />}
                </div>
              ))}
            </div>
          </details>
        </section>
      </div>
    </div>
  );
}

export const withDraft = (prompts: ExamPrompt[], id: string, draft: ExamDraft) =>
  prompts.map((item) => (item.id === id ? { ...item, draft } : item));

/** A list of things to write or to say. */
export function PromptLinks({ prompts, path }: { prompts: ExamPrompt[]; path: (id: string) => string }) {
  const { t } = useI18n();
  return prompts.map((item) => (
    <li key={item.id}>
      <Link className="exam-task" href={path(item.id)}>
        {item.title}
        <span>
          {t(item.draft.text ? "draftStarted" : "examMinutes", { count: item.minutes })}
        </span>
      </Link>
    </li>
  ));
}
