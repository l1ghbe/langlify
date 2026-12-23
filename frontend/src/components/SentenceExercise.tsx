import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { api, type Exercise } from "../api/client";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";
import { Feedback, NextActions } from "./Answered";

interface Props {
  exercise: Exercise;
  isLast: boolean;
  onNext: (isCorrect: boolean) => void;
  onOpenRule: () => void;
}

interface TaskProps {
  exercise: Exercise;
  isPending: boolean;
  onAnswer: (sentence: string) => void;
}

/** Words are put into the sentence one by one, and go back when they are pressed there. */
function Order({ exercise, isPending, onAnswer }: TaskProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  // Places in the list, not words: a sentence may have the same word twice.
  const [chosen, setChosen] = useState<number[]>([]);
  const word = (index: number) => exercise.tiles[index] ?? "";
  return (
    <>
      <ol className="built" lang={language} aria-label={t("yourSentence")}>
        {chosen.map((index) => (
          <li key={index}>
            <button
              type="button"
              className="tile"
              aria-label={t("takeBack", { word: word(index) })}
              onClick={() => setChosen(chosen.filter((item) => item !== index))}
            >
              {word(index)}
            </button>
          </li>
        ))}
      </ol>
      <div className="tiles" lang={language}>
        {exercise.tiles.map((tile, index) => (
          <button
            key={index}
            type="button"
            className="tile"
            disabled={chosen.includes(index)}
            onClick={() => setChosen([...chosen, index])}
          >
            {tile}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="primary"
        disabled={chosen.length < 2 || isPending}
        onClick={() => onAnswer(chosen.map(word).join(" "))}
      >
        {t("check")}
      </button>
    </>
  );
}

/** First find the wrong word, then write the right one in its place. */
function Correct({ exercise, isPending, onAnswer }: TaskProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const words = (exercise.wrong ?? "").split(" ");
  const [found, setFound] = useState<number | null>(null);
  const [typed, setTyped] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() && !isPending)
      onAnswer(words.map((word, index) => (index === found ? typed.trim() : word)).join(" "));
  };
  const wrong = found === null ? "" : (words[found] ?? "");
  // The signs after the word stay when the word is replaced.
  const sign = wrong.match(/[.,!?]+$/)?.[0] ?? "";
  return (
    <>
      {/* A sentence and not a row of tiles: nothing has to be put in order here. */}
      <p className="fix" lang={language} role="group" aria-label={t("findWrong")}>
        {words.map((word, index) => (
          <span key={index}>
            <button
              type="button"
              className="fix-word"
              aria-pressed={index === found}
              onClick={() => {
                setFound(index);
                setTyped("");
              }}
            >
              {word}
            </button>
            {index === found && (
              <span className="fix-new" aria-hidden="true">
                {typed.trim() || "…"}
                {sign}
              </span>
            )}{" "}
          </span>
        ))}
      </p>
      {found !== null && (
        <form key={found} className="typed" onSubmit={submit}>
          <p className="hint">
            {t("insteadOf")} <span lang={language}>{wrong.slice(0, wrong.length - sign.length)}</span>
          </p>
          <input
            autoFocus
            aria-label={t("writeInstead", { word: wrong.slice(0, wrong.length - sign.length) })}
            lang={language}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={60}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
          <button type="submit" className="primary" disabled={!typed.trim() || isPending}>
            {t("check")}
          </button>
        </form>
      )}
    </>
  );
}

function Translate({ exercise, isPending, onAnswer }: TaskProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const [typed, setTyped] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() && !isPending) onAnswer(typed);
  };
  return (
    <form className="typed" onSubmit={submit}>
      <p className="hint">
        {t("useWords")} <span lang={language}>{exercise.hint}</span>
      </p>
      <input
        autoFocus
        aria-label={t("writeSentence")}
        lang={language}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={200}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      <button type="submit" className="primary" disabled={!typed.trim() || isPending}>
        {t("check")}
      </button>
    </form>
  );
}

const TASKS = {
  order: { Task: Order, text: "orderTask" },
  correct: { Task: Correct, text: "correctTask" },
  translate: { Task: Translate, text: "translateTask" },
} as const;

/** The whole sentence is the answer: put it together, correct it or translate it. */
export function SentenceExercise({ exercise, isLast, onNext, onOpenRule }: Props) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const attempt = useMutation({ mutationFn: (text: string) => api.answer(exercise.id, text) });
  const result = attempt.data;
  const isCorrect = result?.verdict === "correct";
  const { Task, text } = TASKS[exercise.kind as keyof typeof TASKS];
  return (
    <section className="exercise sentence">
      <div className="phrase-side">
        <h1 className={result ? "translation" : "translation sentence-task"}>
          {exercise.translation}
        </h1>
        {result && (
          <>
            <p className="sentence-right" lang={language}>
              {result.solution}
            </p>
            {/* The user may have written it in another order, and that is right as well. */}
            {attempt.variables !== result.solution && !(isCorrect && exercise.kind === "correct") && (
              <p className="sentence-given">
                {t("yourAnswer")}{" "}
                <span lang={language} data-wrong={!isCorrect}>
                  {attempt.variables}
                </span>
              </p>
            )}
          </>
        )}
      </div>
      <div className="answer-side">
        <Feedback
          result={result}
          isError={attempt.isError}
          task={t(text)}
          wrong={t("wrongSentence")}
        />
        {!result && (
          <div className="sentence-work">
            <Task exercise={exercise} isPending={attempt.isPending} onAnswer={attempt.mutate} />
          </div>
        )}
        {result && (
          <NextActions
            exercise={exercise}
            result={result}
            isLast={isLast}
            onNext={onNext}
            onOpenRule={onOpenRule}
          />
        )}
      </div>
    </section>
  );
}
