import type { ExamAnswer, ExamTask } from "../api/client";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";
import { TypedInput } from "./TypedInput";

interface Props {
  questions: ExamTask["questions"];
  answers: Record<string, string>;
  onAnswer: (id: string, answer: string) => void;
  /** Only after they are checked. */
  results?: ExamAnswer[];
  disabled: boolean;
  /** Two tasks on one page may have questions with the same ids. */
  name?: string;
}

function resultOf(option: string, answer: string | undefined, result: ExamAnswer | undefined) {
  if (!result) return undefined;
  if (option === result.answer) return "right";
  return option === answer ? "wrong" : undefined;
}

/** Questions of one text: an option to choose, or a word to type. */
export function ExamQuestions({ questions, answers, onAnswer, results, disabled, name = "" }: Props) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  return questions.map((question) => {
    const result = results?.find((item) => item.id === question.id);
    const answer = answers[question.id];
    return (
      <fieldset key={question.id} disabled={disabled}>
        <legend>
          {question.prompt && <span className="exam-prompt">{question.prompt}</span>}
          {question.text && <span lang={language}>{question.text}</span>}
        </legend>
        {question.options.map((option) => (
          <label
            key={option}
            lang={language}
            className="exam-option"
            data-result={resultOf(option, answer, result)}
          >
            <input
              type="radio"
              name={`${name}${question.id}`}
              checked={answer === option}
              onChange={() => onAnswer(question.id, option)}
            />
            {option}
          </label>
        ))}
        {question.options.length === 0 && (
          <TypedInput
            className="exam-input"
            aria-label={t("examTyped")}
            maxLength={200}
            value={answer ?? ""}
            data-result={result && (result.is_right ? "right" : "wrong")}
            onChange={(value) => onAnswer(question.id, value)}
          />
        )}
        {result && (
          <p className="exam-why">
            <strong>{t(result.is_right ? "correct" : "examWrong")}</strong>{" "}
            {!result.is_right && question.options.length === 0 && (
              <>
                <strong lang={language}>{result.answer}.</strong>{" "}
              </>
            )}
            {result.why}
          </p>
        )}
      </fieldset>
    );
  });
}
