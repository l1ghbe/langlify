import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, type HomeData, type Level, type LevelPage, type LevelTry } from "../api/client";
import { formatDates } from "../dates";
import { useI18n } from "../i18n";
import { levelTestPath, testPath, topicsOf } from "../map";
import { codePath, HOME, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { Notice } from "./Notice";
import { HomeSkeleton } from "./Skeleton";
import { Title } from "./Title";

export function useLevel(level: Level) {
  const { language } = useI18n();
  const queryKey = ["level", level.code, language];
  const query = useQuery({
    queryKey,
    queryFn: () => api.level(level.code),
    placeholderData: keepPreviousData,
  });
  return { queryKey, query };
}

function Latest({ page, latest }: { page: LevelPage; latest: LevelTry }) {
  const { t, language } = useI18n();
  return (
    <div className="level-latest">
      <p>{t("levelLatest", { date: formatDates(language, latest.taken_at.slice(0, 10)) })}</p>
      <ul>
        {page.areas.map((area) => (
          <li key={area.code}>
            {area.title}
            <strong>
              {latest.areas.find((item) => item.code === area.code)?.right ?? 0}/{area.questions}
            </strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What somebody at this level can do, what the app teaches of it, and the way to the test. */
export function LevelScreen({ level, home }: { level: Level; home: HomeData }) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const { query } = useLevel(level);
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;

  const page = query.data;
  const topics = new Map(topicsOf(home).map((topic) => [topic.code, topic]));
  const exam = home.exams.find((item) => item.level === level.code && item.has_test);
  const total = page.areas.reduce((sum, area) => sum + area.questions, 0);

  return (
    <article className="map exam level-page" aria-labelledby="screen-title">
      <BackLink href={HOME} title={t("myWay")} />
      <Title id="screen-title" className="screen-title" text={`${page.code}. ${page.title}`} />
      <p className="screen-about">{page.about}</p>

      {(total > 0 || exam) && (
        <section className="exam-split">
          <div>
            <h2>{t("levelCheck")}</h2>
            <p>{total > 0 ? t("levelTestAbout", { count: total }) : t("levelExamAbout")}</p>
          </div>
          <div>
            {page.latest && <Latest page={page} latest={page.latest} />}
            {total > 0 ? (
              <Link className="primary" href={levelTestPath(home, level)}>
                {t(page.latest ? "levelResult" : "levelStart")}
              </Link>
            ) : (
              exam && (
                <Link className="primary" href={testPath(exam)}>
                  {t("testOpen")}
                </Link>
              )
            )}
          </div>
        </section>
      )}

      <section>
        <h2>{t("levelCan")}</h2>
        <p>{t("levelCanAbout")}</p>
        {page.groups.map((group) => (
          <section key={group.title} className="exam-group">
            <h3>{group.title}</h3>
            <ul className="abilities">
              {group.items.map((item) => (
                <li key={item.text}>
                  <p>
                    {item.text}
                    <span lang={language}>{item.example}</span>
                  </p>
                  <div>
                    {item.topics.flatMap((code) => {
                      const topic = topics.get(code);
                      return topic ? (
                        <Link key={code} href={codePath(code)} lang={language}>
                          {topic.name}
                        </Link>
                      ) : (
                        []
                      );
                    })}
                    {item.topics.length === 0 && (
                      <span className="ability-missing">{t("levelMissing")}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section className="exam-split">
        <h2>{t("levelBeyond")}</h2>
        <p>{page.beyond}</p>
      </section>

      <section className="exam-split">
        <h2>{t("levelSources")}</h2>
        <ul className="exam-links">
          {page.links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noreferrer">
                {link.title}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
