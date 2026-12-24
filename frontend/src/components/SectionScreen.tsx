import { useMemo, useState } from "react";
import type { HomeData, Section, Topic } from "../api/client";
import { useI18n } from "../i18n";
import { comparisonPath, partPath, sheetPath, tensesPath } from "../map";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { MarkedText, marksOf } from "./MarkedText";
import { Progress } from "./Progress";
import { Title } from "./Title";

interface ItemProps {
  topic: Topic;
  endings: string[];
  /** A long list keeps the large phrase for topics that are open now. */
  isCompact: boolean;
}

function TopicItem({ topic, endings, isCompact }: ItemProps) {
  const language = useTargetLanguage();
  const content = (
    <>
      <span className="topic-name" lang={language}>
        {topic.name}
      </span>
      <span className="topic-state">
        <Progress of={topic} />
      </span>
      <span className="topic-question">{topic.title}</span>
      {!isCompact && (
        <span className="topic-example">
          <MarkedText text={topic.example.text} reel={endings} />
        </span>
      )}
      {(!isCompact || topic.parts.length > 1) && (
        <span className="topic-levels">
          {topic.parts.map((part) => (
            <span key={part.code} className={part.total ? "level-chip" : "level-chip level-soon"}>
              {part.level}
            </span>
          ))}
        </span>
      )}
    </>
  );
  return (
    <li>
      {topic.total ? (
        <Link
          className="topic-item"
          href={codePath(topic.code)}
          opens={{ name: topic.name, lang: language }}
        >
          {content}
        </Link>
      ) : (
        <div className="topic-item topic-soon">{content}</div>
      )}
    </li>
  );
}

/** More topics than this need a filter. */
const LONG = 12;

/** The last choice for each section, so that "back" from a topic opens the same list. */
const chosenLevels = new Map<string, string | null>();

interface SectionProps {
  section: Section;
  /** The level of the user. A long list opens on it. */
  level: string | null;
  back?: { href: string; title: string } | undefined;
}

/** A tab: every topic of one kind. */
export function SectionScreen({ section, level, back }: SectionProps) {
  const { t } = useI18n();
  const isLong = section.topics.length > LONG;
  const levels = isLong
    ? [...new Set(section.topics.flatMap((topic) => topic.parts.map((part) => part.level)))].sort()
    : [];
  const [chosen, setChosen] = useState(() => {
    const last = chosenLevels.get(section.code);
    return last !== undefined ? last : level && levels.includes(level) ? level : null;
  });
  const choose = (next: string | null) => {
    chosenLevels.set(section.code, next);
    setChosen(next);
  };
  const topics =
    isLong && chosen
      ? section.topics.filter((topic) => topic.parts.some((part) => part.level === chosen))
      : section.topics;
  // What an ending turns through before it stops: the endings of the other topics.
  const endings = useMemo(
    () => [...new Set(section.topics.flatMap((topic) => marksOf(topic.example.text)))],
    [section],
  );
  return (
    <section className="map" aria-labelledby="screen-title">
      {back && <BackLink {...back} />}
      <Title id="screen-title" className="screen-title" text={section.title} />
      <p className="screen-about">{section.about}</p>
      {section.has_tenses && (
        <div className="section-tools">
          <Link className="secondary" href={tensesPath(section)}>
            {t("tenses")}
          </Link>
        </div>
      )}
      {(section.has_comparison || section.has_sheet) && (
        <div className="section-tools">
          {section.has_sheet && (
            <Link className="secondary" href={sheetPath(section)}>
              {t("sheet")}
            </Link>
          )}
          {section.has_comparison && (
            <Link className="secondary" href={comparisonPath(section)}>
              {t("compare")}
            </Link>
          )}
        </div>
      )}
      {isLong && (
        <div className="level-filter" role="group" aria-label={t("levels")}>
          {[null, ...levels].map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === chosen}
              onClick={() => choose(item)}
            >
              {item ?? t("allLevels")}
            </button>
          ))}
        </div>
      )}
      <ul key={chosen} className={isLong ? "topics topics-compact" : "topics"}>
        {topics.map((topic) => (
          <TopicItem
            key={topic.code}
            topic={topic}
            endings={endings}
            isCompact={isLong && (!topic.answered || topic.answered === topic.total)}
          />
        ))}
      </ul>
    </section>
  );
}

/** Every section in one list: the way to all topics on a phone. */
export function TopicsScreen({ home }: { home: HomeData }) {
  const { t, plural } = useI18n();
  return (
    <section className="map" aria-labelledby="screen-title">
      <Title id="screen-title" className="screen-title" text={t("topics")} />
      <ul className="section-list">
        {home.sections.map((section) => (
          <li key={section.code}>
            <Link className="section-row" href={codePath(section.code)} opens={{ name: section.title }}>
              <span className="section-row-name">{section.title}</span>
              <span className="section-row-count">{plural("topicCount", section.topics.length)}</span>
              <span className="section-row-about">{section.about}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A topic that grows with the level. */
export function TopicScreen({ topic }: { topic: Topic }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  return (
    <section className="map" aria-labelledby="screen-title">
      <Title id="screen-title" className="screen-title" lang={language} text={topic.name} />
      <p className="screen-about">{topic.title}</p>
      <ol className="parts" aria-label={t("levels")}>
        {topic.parts.map((part) => {
          const content = (
            <>
              <span className="part-level">{part.level}</span>
              <span className="part-title">{part.title}</span>
              <span className="topic-state">
                <Progress of={part} />
              </span>
            </>
          );
          return (
            <li key={part.code}>
              {part.total ? (
                <Link
                  className="part"
                  href={partPath(topic, part)}
                  opens={{ name: topic.name, lang: language }}
                >
                  {content}
                </Link>
              ) : (
                <div className="part part-soon">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
