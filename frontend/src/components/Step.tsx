import { useI18n } from "../i18n";
import { Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { type Counts, isDone, Progress } from "./Progress";

interface StepProps {
  name: string;
  question: string;
  counts: Counts;
  /** null: nothing is written yet. */
  href: string | null;
  /** By default, when every exercise is answered. */
  done?: boolean;
}

/** One row of a list of things to learn, with a mark for its state. */
export function Step({ name, question, counts, href, done = isDone(counts) }: StepProps) {
  const language = useTargetLanguage();
  const state = !counts.total ? "soon" : done ? "done" : counts.answered ? "started" : "new";
  const content = (
    <>
      <span className={`step-mark step-${state}`} aria-hidden="true" />
      <span className="step-name" lang={language}>
        {name}
      </span>
      <span className="step-question">{question}</span>
      <span className="topic-state">
        <Progress of={counts} />
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link className="step" href={href} opens={{ name, lang: language }}>
          {content}
        </Link>
      ) : (
        <div className="step">{content}</div>
      )}
    </li>
  );
}

/** Something to know that the app does not teach yet. */
export function MissingStep({ title, example }: { title: string; example: string | null }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  return (
    <li>
      <div className="step">
        <span className="step-mark step-soon" aria-hidden="true" />
        <span className="step-name">{title}</span>
        <span className="step-question" lang={language}>
          {example}
        </span>
        <span className="topic-state">{t("soon")}</span>
      </div>
    </li>
  );
}
