import { useMutation } from "@tanstack/react-query";
import { api, type Exercise } from "../api/client";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";
import { Feedback, NextActions } from "./Answered";
import { ListenButton } from "./ListenButton";
import { Translation } from "./Translation";

interface Props {
  exercise: Exercise;
  isLast: boolean;
  onNext: (isCorrect: boolean, solution: string) => void;
  onOpenRule: () => void;
}

/** Somebody says something, and the user chooses what to say back. */
export function ReplyExercise({ exercise, isLast, onNext, onOpenRule }: Props) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const attempt = useMutation({ mutationFn: (reply: string) => api.answer(exercise.id, reply) });
  const result = attempt.data;
  return (
    <section className="exercise reply">
      <div className="phrase-side">
        <h1 className="reply-said" lang={language}>
          {exercise.say}
        </h1>
        <Translation exercise={exercise} isAnswered={Boolean(result)} />
        {exercise.say && !result && <ListenButton text={exercise.say} />}
      </div>
      <div className="answer-side">
        <Feedback
          result={result}
          isError={attempt.isError}
          task={t("chooseReply")}
          wrong={t("wrongReply")}
        />
        <div className="replies">
          {exercise.options.map((option) => (
            <button
              key={option}
              type="button"
              lang={language}
              className="ending"
              aria-pressed={attempt.variables === option && !attempt.isError}
              data-result={
                result &&
                (option === result.solution
                  ? "right"
                  : attempt.variables === option
                    ? "wrong"
                    : "other")
              }
              disabled={attempt.isPending || Boolean(result)}
              onClick={() => attempt.mutate(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <NextActions
          exercise={exercise}
          result={result}
          isLast={isLast}
          onNext={onNext}
          onOpenRule={onOpenRule}
        />
      </div>
    </section>
  );
}
