import { useMutation } from "@tanstack/react-query";
import { type CSSProperties, type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, type Exercise } from "../api/client";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";

interface Props {
  exercise: Exercise;
  /** The word is remembered and typed, not chosen. */
  isTyped?: boolean;
  isLast: boolean;
  onNext: (isCorrect: boolean) => void;
  onOpenRule: () => void;
}

export function EndingExercise({ exercise, isTyped = false, isLast, onNext, onOpenRule }: Props) {
  const { t, plural } = useI18n();
  const language = useTargetLanguage();
  const nextButton = useRef<HTMLButtonElement>(null);
  const slot = useRef<HTMLSpanElement>(null);
  const endings = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState("");
  // Somebody without the letters of this language on the keyboard is not stuck.
  const [isChoosing, setIsChoosing] = useState(!isTyped);
  const attempt = useMutation({ mutationFn: (ending: string) => api.answer(exercise.id, ending) });
  const result = attempt.data;
  const isWord = exercise.kind === "word";
  const isCorrect = result?.verdict === "correct";
  const shown = result?.accepted;

  useEffect(() => {
    if (result) nextButton.current?.focus();
  }, [result]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() && !result && !attempt.isPending) attempt.mutate(typed);
  };

  // The right ending flies into the word from its own button. The movement itself is in styles.css;
  // here we only measure where it starts.
  useLayoutEffect(() => {
    if (!shown || !slot.current) return;
    const button = endings.current?.children[exercise.options.indexOf(shown)];
    if (!button) return;
    const from = button.getBoundingClientRect();
    const to = slot.current.getBoundingClientRect();
    const { style } = slot.current;
    style.setProperty("--from-x", `${from.x + from.width / 2 - (to.x + to.width / 2)}px`);
    style.setProperty("--from-y", `${from.y + from.height / 2 - (to.y + to.height / 2)}px`);
    style.setProperty("--from-scale", `${from.height / (to.height || 1)}`);
  }, [shown, exercise.options]);

  // The word that changes gets its own line; the rest of the phrase stays above it.
  const split = exercise.before.lastIndexOf(" ") + 1;
  // The longest line that cannot be broken decides how large the letters may be.
  const ending = Math.max(...exercise.options.map((option) => option.length));
  // A long start takes two lines, and whole words as answers take three. The letters are smaller
  // then, and everything stays on the screen.
  const startLetters = isWord ? (split > 14 ? 12 : 10) : split > 9 ? 10 : 0;
  const words = exercise.before.slice(0, split).split(" ").map((word) => word.length);
  const lastLine = exercise.before.length - split + ending + exercise.after.length - 1;
  const letters = Math.max(lastLine, startLetters, ...words);

  return (
    <section className="exercise">
      <div className="phrase-side">
        <p key={exercise.translation} className="translation swap">
          {exercise.translation}
        </p>
        <h1 className="phrase" lang={language} style={{ "--letters": letters } as CSSProperties}>
          <span className="line line-start">{exercise.before.slice(0, split)}</span>
          <span className="line">
            {exercise.before.slice(split)}
            <span
              ref={slot}
              className={result ? `slot slot-filled ${isCorrect ? "slot-right" : "slot-calm"}` : "slot"}
            >
              {shown ?? <span aria-label={t(isWord ? "emptyWord" : "emptyEnding")}>?</span>}
            </span>
            {/* A question or a call looks like one. A full stop would only take space. */}
            {exercise.after !== "." && exercise.after}
          </span>
        </h1>
      </div>

      <div className="answer-side">
        <div className="feedback" aria-live="polite">
          {result ? (
            <>
              <h2 className={isCorrect ? "pop" : undefined}>{isCorrect
                  ? t("correct")
                  : result.verdict === "missing_marks"
                    ? t("missingMarks")
                    : t(isWord ? "wrongWord" : "wrong")}</h2>
              <p>{result.reason}</p>
              {!isCorrect && <p className="returns">{t("repeatsToday")}</p>}
              {result.returns_in_days !== null && (
                <p className="returns">{plural("comesBack", result.returns_in_days)}</p>
              )}
            </>
          ) : (
            <p>{attempt.isError ? t("saveFailed") : t(isChoosing ? (isWord ? "chooseWord" : "chooseEnding") : "typeWord")}</p>
          )}
        </div>

        {!isChoosing && (
          <form className="typed" onSubmit={send}>
            <input
              // The only thing to do on this screen is to type.
              autoFocus
              aria-label={t("typeWord")}
              lang={language}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={100}
              value={typed}
              disabled={Boolean(result)}
              data-wrong={result && !isCorrect}
              onChange={(event) => setTyped(event.target.value)}
            />
            {!result && (
              <>
                <button type="submit" className="primary" disabled={!typed.trim() || attempt.isPending}>
                  {t("check")}
                </button>
                <button type="button" className="secondary" onClick={() => setIsChoosing(true)}>
                  {t("showOptions")}
                </button>
              </>
            )}
          </form>
        )}

        {isChoosing && <div className={isWord ? "endings endings-words" : "endings"} ref={endings} style={{ "--letters": ending } as CSSProperties}>
          {exercise.options.map((ending) => (
            <button
              key={ending}
              type="button"
              lang={language}
              className="ending"
              aria-pressed={attempt.variables === ending && !attempt.isError}
              disabled={attempt.isPending || Boolean(result)}
              onClick={() => attempt.mutate(ending)}
            >
              {ending}
            </button>
          ))}
        </div>}

        {/* The rule opens only after the answer: before it, the exercise stays an exercise. */}
        <div className={result ? "actions" : "actions hidden"}>
          <button type="button" className="secondary" disabled={!result} onClick={onOpenRule}>
            {t(exercise.page)}
          </button>
          <button
            ref={nextButton}
            type="button"
            className="primary"
            disabled={!result}
            onClick={() => onNext(isCorrect)}
          >
            {isLast && isCorrect ? t("finish") : t("next")}
          </button>
        </div>
      </div>
    </section>
  );
}
