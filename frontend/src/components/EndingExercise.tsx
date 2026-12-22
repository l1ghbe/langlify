import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api, type Exercise } from "../api/client";
import { useI18n } from "../i18n";

interface Props {
  exercise: Exercise;
  isLast: boolean;
  onNext: (isCorrect: boolean) => void;
}

export function EndingExercise({ exercise, isLast, onNext }: Props) {
  const { t, plural } = useI18n();
  const nextButton = useRef<HTMLButtonElement>(null);
  const attempt = useMutation({ mutationFn: (ending: string) => api.answer(exercise.id, ending) });
  const result = attempt.data;
  const isCorrect = result?.verdict === "correct";
  const shown = result?.accepted;

  useEffect(() => {
    if (result) nextButton.current?.focus();
  }, [result]);

  // The word that changes gets its own line; the rest of the phrase stays above it.
  const split = exercise.before.lastIndexOf(" ") + 1;

  return (
    <section className="exercise">
      <div className="phrase-side">
        <p className="translation">{exercise.translation}</p>
        <h1 className="phrase" lang="pl">
          <span className="line">{exercise.before.slice(0, split)}</span>
          <span className="line">
            {exercise.before.slice(split)}
            <span className={result ? "slot slot-filled" : "slot"}>
              {shown ?? <span aria-label={t("emptyEnding")}>?</span>}
            </span>
          </span>
        </h1>
      </div>

      <div className="answer-side">
        <div className="feedback" aria-live="polite">
          {result ? (
            <>
              <h2>{isCorrect ? t("correct") : t("wrong")}</h2>
              <p>{result.reason}</p>
              {!isCorrect && <p className="returns">{t("repeatsToday")}</p>}
              {result.returns_in_days !== null && (
                <p className="returns">{plural("comesBack", result.returns_in_days)}</p>
              )}
            </>
          ) : (
            <p>{attempt.isError ? t("saveFailed") : t("chooseEnding")}</p>
          )}
        </div>

        <div className="endings">
          {exercise.options.map((ending) => (
            <button
              key={ending}
              type="button"
              lang="pl"
              className="ending"
              aria-pressed={attempt.variables === ending && !attempt.isError}
              disabled={attempt.isPending || Boolean(result)}
              onClick={() => attempt.mutate(ending)}
            >
              {ending}
            </button>
          ))}
        </div>

        <button
          ref={nextButton}
          type="button"
          className={result ? "primary" : "primary hidden"}
          disabled={!result}
          onClick={() => onNext(isCorrect)}
        >
          {isLast && isCorrect ? t("finish") : t("next")}
        </button>
      </div>
    </section>
  );
}
