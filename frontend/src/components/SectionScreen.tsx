import type { Section, Topic } from "../api/client";
import { useI18n } from "../i18n";
import { comparisonPath, partPath } from "../map";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { MarkedText } from "./MarkedText";
import { Progress } from "./Progress";

function TopicItem({ topic }: { topic: Topic }) {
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
        <MarkedText text={topic.example.text} />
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
        <Link className="topic-item" href={codePath(topic.code)}>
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
  return (
    <section className="map" aria-labelledby="screen-title">
      <h1 id="screen-title" className="screen-title">
        {section.title}
      </h1>
      <p className="screen-about">{section.about}</p>
      {section.has_comparison && (
        <Link className="secondary compare-link" href={comparisonPath(section)}>
          {t("compare")}
        </Link>
      )}
      <ul className="topics">
        {section.topics.map((topic) => (
          <TopicItem key={topic.code} topic={topic} />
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
      <h1 id="screen-title" className="screen-title" lang={language}>
        {topic.name}
      </h1>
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
                <Link className="part" href={partPath(topic, part)}>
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
