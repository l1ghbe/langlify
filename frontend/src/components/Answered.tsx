import { useEffect, useRef } from "react";
import type { AttemptResult, Exercise } from "../api/client";
import { useI18n } from "../i18n";
import { burst } from "../motion";
import { playSound } from "../sound";
import { ListenButton } from "./ListenButton";
import { Report } from "./Report";

interface FeedbackProps {
  result: AttemptResult | undefined;
  isError: boolean;
  /** What to do, until there is an answer. */
  task: string;
  wrong: string;
}

/** The task, and after the answer: right or not, why, and when it comes back. */
export function Feedback({ result, isError, task, wrong }: FeedbackProps) {
  const { t, plural } = useI18n();
  const isCorrect = result?.verdict === "correct";
  return (
    <div className="feedback" aria-live="polite">
      {result ? (
        <>
          <h2 className={isCorrect ? "pop" : undefined} data-wrong={!isCorrect}>
            {isCorrect
              ? t("correct")
              : result.verdict === "missing_marks"
                ? t("missingMarks")
                : wrong}
          </h2>
          <p>{result.reason}</p>
          {!isCorrect && <p className="returns">{t("repeatsToday")}</p>}
          {isCorrect && result.returns_in_days !== null && (
            <p className="returns">{plural("comesBack", result.returns_in_days)}</p>
          )}
        </>
      ) : (
        <p>{isError ? t("saveFailed") : task}</p>
      )}
    </div>
  );
}

interface NextProps {
  exercise: Exercise;
  result: AttemptResult | undefined;
  isLast: boolean;
  /** The solution is known only after an answer. */
  onNext: (isCorrect: boolean, solution: string) => void;
  onOpenRule: () => void;
}

/** The rule opens only after the answer: before it, the exercise stays an exercise. */
export function NextActions({ exercise, result, isLast, onNext, onOpenRule }: NextProps) {
  const { t } = useI18n();
  const nextButton = useRef<HTMLButtonElement>(null);
  const isCorrect = result?.verdict === "correct";
  useEffect(() => {
    if (!result) return;
    nextButton.current?.focus();
    playSound(isCorrect ? "right" : "wrong");
    if (!isCorrect) return;
    // The ending lands first.
    const slot = document.querySelector(".slot-right");
    burst(slot ?? document.querySelector(".sentence-right"), slot ? 220 : 0);
  }, [result, isCorrect]);
  return (
    <>
    <div className={result ? "actions" : "actions hidden"}>
      <button type="button" className="secondary" disabled={!result} onClick={onOpenRule}>
        {t(exercise.page)}
      </button>
      {result && <ListenButton text={result.solution} />}
      <button
        ref={nextButton}
        type="button"
        className="primary"
        disabled={!result}
        onClick={() => result && onNext(isCorrect, result.solution)}
      >
        {isLast && isCorrect ? t("finish") : t("next")}
      </button>
    </div>
    {/* Its place is kept, so the options do not move when the answer comes. */}
    <Report exerciseId={exercise.id} isHidden={!result} />
    </>
  );
}
