import type { Topic } from "../api/client";
import { useI18n } from "../i18n";
import { codePath, Link } from "../router";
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
  /** The step to take now. */
  isNext?: boolean;
}

const stateOf = (counts: Counts, done: boolean) =>
  !counts.total ? "soon" : done ? "done" : counts.answered ? "started" : "new";

/** One row of a list of things to learn, with a mark for its state. */
export function Step({ name, question, counts, href, done = isDone(counts), isNext = false }: StepProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const content = (
    <>
      <span
        className={`step-mark step-${stateOf(counts, done)}`}
        // A phone shows the first letter inside the mark, or a tick.
        data-letter={name.match(/\p{L}/u)?.[0]}
        aria-hidden="true"
      >
        {done && counts.total > 0 && (
          <svg viewBox="0 0 24 24" width="24" height="24">
            <path d="m5 13 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span className="step-name" lang={language}>
        {name}
      </span>
      <span className="step-question">{question}</span>
      <span className="topic-state">
        {/* One mark is enough to look at, and what comes back goes first. */}
        {isNext && (
          <span className={counts.due ? "visually-hidden" : "step-now"}>{t("stepNow")}</span>
        )}
        <Progress of={counts} />
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link className={isNext ? "step step-next" : "step"} href={href} opens={{ name, lang: language }}>
          {content}
        </Link>
      ) : (
        <div className="step">{content}</div>
      )}
    </li>
  );
}

interface WideStepProps {
  title: string;
  example: string | null;
  topics: Topic[];
  counts: Counts;
  done: boolean;
}

/** Something to know that several topics teach together. */
export function WideStep({ title, example, topics, counts, done }: WideStepProps) {
  const language = useTargetLanguage();
  return (
    <li>
      <div className="step">
        <span className={`step-mark step-${stateOf(counts, done)}`} aria-hidden="true" />
        <span className="step-name">{title}</span>
        <span className="step-question">
          <span lang={language}>{example}</span>
          <span className="step-links">
            {topics.map((topic) => (
              <Link key={topic.code} href={codePath(topic.code)}>
                {topic.title}
              </Link>
            ))}
          </span>
        </span>
        <span className="topic-state">
          <Progress of={counts} />
        </span>
      </div>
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
