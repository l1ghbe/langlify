import type { HomeData, Topic } from "../api/client";
import { useI18n } from "../i18n";
import { Link, TODAY, topicPath } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { MarkedText } from "./MarkedText";

function Today({ home }: { home: HomeData }) {
  const { t, plural } = useI18n();
  const language = useTargetLanguage();
  const next = home.next_topic;
  return (
    <section className="today">
      <h1>{t("today")}</h1>
      <div>
        <p>{home.due ? plural("mistakesDue", home.due) : t(next ? "nothingDue" : "allDone")}</p>
        {home.due > 0 ? (
          <Link className="primary" href={TODAY}>
            {t("repeatMistakes")}
          </Link>
        ) : (
          next && (
            <Link className="primary" href={topicPath(next.code)}>
              {t(next.is_started ? "continueTopic" : "startTopic")}{" "}
              <span lang={language}>{next.name}</span>
            </Link>
          )
        )}
      </div>
    </section>
  );
}

function TopicState({ topic }: { topic: Topic }) {
  const { t, plural } = useI18n();
  if (!topic.total) return t("soon");
  if (topic.due) return <strong>{plural("topicDue", topic.due)}</strong>;
  if (!topic.answered) return t("newTopic");
  return t("progress", { answered: topic.answered, total: topic.total });
}

function TopicItem({ topic }: { topic: Topic }) {
  const language = useTargetLanguage();
  const content = (
    <>
      <span className="topic-name" lang={language}>
        {topic.name}
      </span>
      <span className="topic-state">
        <TopicState topic={topic} />
      </span>
      <span className="topic-question">{topic.title}</span>
      <span className="topic-example">
        <MarkedText text={topic.example.text} />
      </span>
    </>
  );
  return (
    <li>
      {topic.total ? (
        <Link className="topic-item" href={topicPath(topic.code)}>
          {content}
        </Link>
      ) : (
        <div className="topic-item topic-soon">{content}</div>
      )}
    </li>
  );
}

/** What to repeat today, and everything there is to learn. The sections come from the content. */
export function Home({ home }: { home: HomeData }) {
  return (
    <div className="home">
      <Today home={home} />
      {home.sections.map((section) => (
        <section key={section.code} aria-labelledby={section.code}>
          <h2 id={section.code}>{section.title}</h2>
          <p className="section-about">{section.about}</p>
          <ul className="topics">
            {section.topics.map((topic) => (
              <TopicItem key={topic.code} topic={topic} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
