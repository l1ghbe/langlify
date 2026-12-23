import { useMemo } from "react";
import type { Section, Topic } from "../api/client";
import { useI18n } from "../i18n";
import { comparisonPath, partPath, sheetPath } from "../map";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { MarkedText, marksOf } from "./MarkedText";
import { Progress } from "./Progress";
import { Title } from "./Title";

function TopicItem({ topic, endings }: { topic: Topic; endings: string[] }) {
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
      <span className="topic-example">
        <MarkedText text={topic.example.text} reel={endings} />
      </span>
      <span className="topic-levels">
        {topic.parts.map((part) => (
          <span key={part.code} className={part.total ? "level-chip" : "level-chip level-soon"}>
            {part.level}
          </span>
        ))}
      </span>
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

/** A tab: every topic of one kind. */
export function SectionScreen({ section }: { section: Section }) {
  const { t } = useI18n();
  // What an ending turns through before it stops: the endings of the other topics.
  const endings = useMemo(
    () => [...new Set(section.topics.flatMap((topic) => marksOf(topic.example.text)))],
    [section],
  );
  return (
    <section className="map" aria-labelledby="screen-title">
      <Title id="screen-title" className="screen-title" text={section.title} />
      <p className="screen-about">{section.about}</p>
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
      <ul className="topics">
        {section.topics.map((topic) => (
          <TopicItem key={topic.code} topic={topic} endings={endings} />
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
