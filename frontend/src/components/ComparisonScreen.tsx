import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type CSSProperties, useState } from "react";
import { api, type Section } from "../api/client";
import { useI18n } from "../i18n";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";

/** "Piję wod[ę]." is the start, the word without its ending, the ending, and the rest. */
function split(text: string) {
  const [before = "", ending = "", after = ""] = text.split(/[[\]]/);
  const start = before.lastIndexOf(" ") + 1;
  return { start: before.slice(0, start), stem: before.slice(start), ending, after };
}

/** One word on the whole screen. Only its ending changes when another case is pressed. */
export function ComparisonScreen({ section }: { section: Section }) {
  const { t, language } = useI18n();
  const targetLanguage = useTargetLanguage();
  const [chosen, setChosen] = useState({ word: 0, topic: 0 });
  const query = useQuery({
    queryKey: ["comparison", section.code, language],
    queryFn: () => api.comparison(section.code),
    placeholderData: keepPreviousData,
  });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;

  const { title, about, topics, words } = query.data;
  const word = words[chosen.word];
  const form = word?.forms[chosen.topic];
  if (!word || !form) return null;
  const { start, stem, ending, after } = split(form.text);
  // The size stays the same for one word, so that nothing but the ending moves.
  const letters = Math.max(
    ...word.forms.map((item) => {
      const parts = split(item.text);
      return parts.stem.length + Math.max(1, parts.ending.length);
    }),
  );
  const topicOf = (code: string) => section.topics.find((topic) => topic.code === code);
  const topic = topicOf(topics[chosen.topic]?.code ?? "");

  return (
    <section className="map compare" aria-labelledby="screen-title">
      <h1 id="screen-title" className="compare-title">
        {title}
      </h1>
      <p className="compare-about">{about}</p>
      <div className="compare-words" role="group" aria-label={t("compareWords")}>
        {words.map((item, index) => (
          <button
            key={item.word}
            type="button"
            lang={targetLanguage}
            aria-pressed={index === chosen.word}
            onClick={() => setChosen({ ...chosen, word: index })}
          >
            {item.word}
          </button>
        ))}
      </div>
      <div className="compare-shown" aria-live="polite">
        <p
          className="compare-word"
          lang={targetLanguage}
          aria-hidden="true"
          style={{ "--letters": letters } as CSSProperties}
        >
          {stem}
          <span key={`${chosen.word}-${chosen.topic}`} className="compare-ending" data-empty={!ending}>
            {ending || "–"}
          </span>
        </p>
        <p className="compare-sentence" lang={targetLanguage}>
          {start}
          <strong>
            {stem}
            {ending}
          </strong>
          {after}
        </p>
        <p className="compare-translation">{form.translation}</p>
        <p className="compare-note">{form.note}</p>
      </div>
      <div className="compare-topics" role="group" aria-label={section.title}>
        {topics.map((item, index) => (
          <button
            key={item.code}
            type="button"
            aria-pressed={index === chosen.topic}
            onClick={() => setChosen({ ...chosen, topic: index })}
          >
            <span lang={targetLanguage}>{topicOf(item.code)?.name}</span>
            <span>{item.cue}</span>
          </button>
        ))}
      </div>
      {topic && topic.total > 0 && (
        <Link className="secondary compare-practice" href={codePath(topic.code)}>
          {t("comparePractice")} <span lang={targetLanguage}>{topic.name}</span>
        </Link>
      )}
    </section>
  );
}
