import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  api,
  type Exam,
  type ExamGoal,
  type ExamItem,
  type ExamPage,
  type HomeData,
  type Me,
  type Topic,
} from "../api/client";
import { daysLeft, formatDates } from "../dates";
import { useI18n } from "../i18n";
import { sheetPath, testPath, topicsOf } from "../map";
import { codePath, Link } from "../router";
import { useTargetLanguage } from "../targetLanguage";
import { Notice } from "./Notice";
import { isDone } from "./Progress";
import { Fold } from "./Fold";
import { HomeSkeleton } from "./Skeleton";
import { MissingStep, Step, WideStep } from "./Step";
import { Title } from "./Title";

interface DateProps {
  sessions: ExamPage["sessions"];
  chosen: string | null;
  onChoose: (date: string | null) => void;
}

/** The days that are left, or the official dates to choose from. */
function ExamDate({ sessions, chosen, onChoose }: DateProps) {
  const { t, plural, language } = useI18n();
  const [isChoosing, setIsChoosing] = useState(false);
  const ahead = sessions.filter((item) => daysLeft(item.first) >= 0);
  const session = ahead.find((item) => item.first === chosen);

  if (session && !isChoosing) {
    return (
      <section className="exam-date" aria-live="polite">
        <h2 className="exam-days">{plural("daysToExam", daysLeft(session.first))}</h2>
        <p>{formatDates(language, session.first, session.last)}</p>
        <button type="button" className="quiet" onClick={() => setIsChoosing(true)}>
          {t("changeDate")}
        </button>
      </section>
    );
  }
  const choose = (date: string | null) => {
    setIsChoosing(false);
    onChoose(date);
  };
  return (
    <section className="exam-date exam-split">
      <div>
        <h2>{t("examWhen")}</h2>
        <p>{t(ahead.length ? "examWhenAbout" : "examNoDates")}</p>
      </div>
      <div>
        <ul className="exam-sessions">
          {ahead.map((item) => (
            <li key={item.first}>
              <button
                type="button"
                className="exam-session"
                aria-pressed={item.first === chosen}
                onClick={() => choose(item.first)}
              >
                {formatDates(language, item.first, item.last)}
              </button>
            </li>
          ))}
        </ul>
        {session && (
          <button type="button" className="quiet" onClick={() => choose(null)}>
            {t("examUndecided")}
          </button>
        )}
      </div>
    </section>
  );
}

/** Topics as this exam needs them: without the parts of higher levels. */
function forExam(topics: Topic[], levels: string[]) {
  const parts = topics
    .flatMap((topic) => topic.parts)
    .filter((part) => levels.includes(part.level));
  const sum = (key: "total" | "answered" | "due") =>
    parts.reduce((result, part) => result + part[key], 0);
  return {
    counts: { total: sum("total"), answered: sum("answered"), due: sum("due") },
    // A part that is not written yet is still asked at the exam.
    done: parts.every(isDone),
  };
}

interface GroupProps {
  group: ExamPage["groups"][number];
  topics: Map<string, Topic>;
  levels: string[];
  isOpen: boolean;
}

function Group({ group, topics, levels, isOpen }: GroupProps) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const rows = group.items.flatMap((item) => topics.get(item.topic ?? "") ?? []);
  const related = (item: ExamItem) => item.topics.flatMap((code) => topics.get(code) ?? []);
  // Themes are wide, so a topic of the app is only a beginning: there is no mark and no count.
  const isThemes = !rows.length && group.items.every((item) => !item.example);

  return (
    <Fold
      title={group.title}
      isOpen={isOpen}
      note={
        rows.length > 0
          ? t("levelProgress", {
              done: rows.filter((topic) => forExam([topic], levels).done).length,
              total: rows.length,
            })
          : null
      }
    >
      {isThemes ? (
        <ul className="themes">
          {group.items.map((item) => (
            <li key={item.title}>
              {item.title}
              {related(item).map((topic) => (
                <Link key={topic.code} href={codePath(topic.code)} lang={language}>
                  {topic.name}
                </Link>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="steps">
          {group.items.map((item) => {
            const topic = topics.get(item.topic ?? "");
            const others = related(item);
            if (others.length > 0)
              return (
                <WideStep
                  key={item.title}
                  title={item.title ?? ""}
                  example={item.example}
                  topics={others}
                  {...forExam(others, levels)}
                />
              );
            return topic ? (
              <Step
                key={topic.code}
                name={topic.name}
                question={topic.title}
                {...forExam([topic], levels)}
                href={topic.total ? codePath(topic.code) : null}
              />
            ) : (
              <MissingStep key={item.title} title={item.title ?? ""} example={item.example} />
            );
          })}
        </ul>
      )}
    </Fold>
  );
}

interface Props {
  exam: Exam;
  home: HomeData;
  me: Me;
  onGoal: (goal: ExamGoal) => void;
}

/** Everything about one exam: when, what is asked and what to know. */
export function ExamScreen({ exam, home, me, onGoal }: Props) {
  const { t, language } = useI18n();
  const targetLanguage = useTargetLanguage();
  const query = useQuery({
    queryKey: ["exam", exam.code, language],
    queryFn: () => api.exam(exam.code),
    placeholderData: keepPreviousData,
  });
  if (query.isError)
    return <Notice text={t("loadFailed")} action={t("retry")} onAction={() => query.refetch()} />;
  if (!query.data) return <HomeSkeleton />;

  const page = query.data;
  const topics = new Map(topicsOf(home).map((topic) => [topic.code, topic]));
  const codes = home.levels.map((level) => level.code);
  const levels = codes.slice(0, codes.indexOf(exam.level) + 1);

  return (
    <article className="map exam" aria-labelledby="screen-title">
      <Title id="screen-title" className="screen-title" text={page.title} />
      <p className="screen-about">{page.about}</p>

      <ExamDate
        sessions={page.sessions}
        chosen={me.exam === exam.code ? me.exam_date : null}
        onChoose={(date) => onGoal({ exam: exam.code, exam_date: date })}
      />

      <section className="exam-split">
        <div>
          <h2>{t("examParts")}</h2>
          <p>
            {t("examRules", {
              written: page.written_minutes,
              oral: page.oral_minutes,
              percent: page.pass_percent,
            })}
          </p>
          {page.notice && <p className="exam-notice">{page.notice}</p>}
        </div>
        <div>
          <ol className="exam-parts">
            {page.parts.map((part) => (
              <li key={part.code}>
                <h3>{part.title}</h3>
                <p className="exam-part-name" lang={targetLanguage}>
                  {part.name}
                </p>
                <p className="exam-part-size">
                  {t("examPartSize", { minutes: part.minutes, points: part.points })}
                </p>
                <p className="exam-part-about">{part.about}</p>
                {part.has_practice && (
                  <Link className="exam-practise" href={`${codePath(exam.code)}/${part.code}`}>
                    {t("examPractise")}
                  </Link>
                )}
              </li>
            ))}
          </ol>
          <p className="exam-checked">
            {t("examPoints")}
            <br />
            {t("examChecked")} {formatDates(language, page.checked_on)}
          </p>
        </div>
      </section>

      {exam.tests.length > 0 && (
        <section className="exam-split">
          <div>
            <h2>{t("test")}</h2>
            <p>{t("testAbout")}</p>
          </div>
          <div className="exam-player">
            {exam.tests.map((test, index) => (
              <Link
                key={test}
                className={index ? "secondary" : "primary"}
                href={testPath(exam, test)}
              >
                {exam.tests.length > 1 ? t("testVariant", { count: index + 1 }) : t("testOpen")}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>{t("examKnow")}</h2>
        <p>{t("examKnowAbout")}</p>
        {home.sections
          .filter((section) => section.has_sheet)
          .map((section) => (
            <Link key={section.code} className="secondary exam-sheet" href={sheetPath(section)}>
              {t("sheet")}: {section.title}
            </Link>
          ))}
        {page.groups.map((group, index) => (
          <Group key={group.title} group={group} topics={topics} levels={levels} isOpen={index === 0} />
        ))}
      </section>

      <section className="exam-split">
        <h2>{t("examLinks")}</h2>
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
