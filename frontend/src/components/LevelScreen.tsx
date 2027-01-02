import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type HomeData, type Level, type LevelPage, type LevelTry } from "../api/client";
import { formatDates } from "../dates";
import { useI18n } from "../i18n";
import { levelPath, levelPromptPath, levelTestPath, testPath, topicsOf } from "../map";
import { codePath, HOME, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { BackLink } from "./BackLink";
import { Prompt, PromptLinks, withDraft } from "./ExamPrompt";
import { Fold } from "./Fold";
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
  const exam = home.exams.find((item) => item.level === level.code && item.tests.length > 0);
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

      {page.prompts.length > 0 && (
        <section className="exam-split">
          <div>
            <h2>{t("levelSay")}</h2>
            <p>{t("levelSayAbout")}</p>
          </div>
          <ol className="exam-tasks">
            <PromptLinks prompts={page.prompts} path={(id) => levelPromptPath(home, level, id)} />
          </ol>
        </section>
      )}

      <section>
        <h2>{t("levelCan")}</h2>
        <p>{t("levelCanAbout")}</p>
        {page.groups.map((group, index) => (
          <Fold key={group.title} title={group.title} isOpen={index === 0}>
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
                    {item.stories.flatMap((code) => {
                      const story = home.stories.find((one) => one.code === code);
                      return story ? (
                        <Link key={code} href={codePath(code)}>
                          {story.title}
                        </Link>
                      ) : (
                        []
                      );
                    })}
                    {item.topics.length + item.stories.length === 0 && (
                      <span className="ability-missing">{t("levelMissing")}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Fold>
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

/** Something to write or to say at this level, with a checklist and a sample. */
export function LevelPrompt({ level, home, promptId }: { level: Level; home: HomeData; promptId: string }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { query } = useLevel(level);
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;
  const page = query.data;
  const prompt = page.prompts.find((item) => item.id === promptId);
  if (!prompt) return <Notice title={t("notFoundTitle")} text={t("notFound")} />;
  return (
    <article className="map exam" aria-labelledby="screen-title">
      <BackLink href={levelPath(home, level)} title={`${page.code}. ${page.title}`} />
      <Title id="screen-title" className="screen-title" text={prompt.title} />
      <Prompt
        id={`${home.language}-${level.code}-${prompt.id}`}
        prompt={prompt}
        save={(draft) => api.saveLevelDraft(level.code, prompt.id, draft)}
        onSaved={(draft) =>
          queryClient.setQueriesData<LevelPage>(
            { queryKey: ["level", level.code] },
            (data) => data && { ...data, prompts: withDraft(data.prompts, prompt.id, draft) },
          )
        }
      />
    </article>
  );
}
