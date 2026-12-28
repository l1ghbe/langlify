import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { useI18n } from "../i18n";
import { marksOf, MarkedText } from "./MarkedText";

/** A phrase from this practice, with the learned part in brackets. */
export interface Learned {
  text: string;
  translation: string;
  /** What else could stand there. The mark turns through it once. */
  others: string[];
}

interface Props {
  /** What the practice was about. null: a repetition of all topics. */
  topic: string | null;
  /** Only a few phrases: another title. */
  isShort?: boolean;
  learned: Learned | null;
  total: number;
  /** Phrases with a mistake: each of them comes back tomorrow. */
  mistakes: number;
  children: ReactNode;
}

/** The longest line, when the phrase takes about three lines. */
const lettersInLine = (text: string) => {
  const plain = text.replace(/[[\]]/g, "");
  return Math.max(Math.ceil(plain.length / 3), ...plain.split(" ").map((word) => word.length), 6);
};

/** The end of a practice shows what has been learned, and not only that it is over. */
export function Finish({ topic, isShort = false, learned, total, mistakes, children }: Props) {
  const { t, plural } = useI18n();
  // One topic is not the whole day.
  const done = topic ? "topicDone" : "doneTitle";
  const title = useRef<HTMLHeadingElement>(null);
  // The button that was pressed is gone, so the keyboard and a screen reader go on from here.
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return (
    <section className="finish">
      <p className="finish-topic">
        {topic ? `${t("finished")} ${topic}` : t(isShort ? "minuteDone" : "finishedMistakes")}
      </p>
      <h1
        ref={title}
        tabIndex={-1}
        style={{ "--letters": lettersInLine(learned?.text ?? t(done)) } as CSSProperties}
      >
        {learned ? (
          <MarkedText
            text={learned.text}
            {...(marksOf(learned.text).length > 0 && { reel: learned.others })}
          />
        ) : (
          t(done)
        )}
      </h1>
      {learned && <p>{learned.translation}</p>}
      <p className="finish-count">
        {plural("phrases", total)}, {t("firstTry", { count: total - mistakes })}.{" "}
        {mistakes ? plural("returnTomorrow", mistakes) : t("noMistakes")}
      </p>
      <div className="finish-actions">{children}</div>
    </section>
  );
}
