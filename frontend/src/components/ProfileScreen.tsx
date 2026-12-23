import { useState } from "react";
import type { HomeData, Me, Start } from "../api/client";
import { daysLeft, formatDates } from "../dates";
import { useI18n } from "../i18n";
import { storiesPath } from "../map";
import { HOME, codePath, Link, SETTINGS } from "../router";
import { BackLink } from "./BackLink";
import { Avatar } from "./AccountMenu";
import { StartQuestion } from "./Home";
import { Title } from "./Title";

interface Props {
  me: Me;
  home: HomeData;
  onStart: (start: Start) => void;
}

/** Who the user is, where they are going, and what is behind. */
export function ProfileScreen({ me, home, onStart }: Props) {
  const { t, plural, language } = useI18n();
  const [isChoosing, setIsChoosing] = useState(false);
  const level = home.levels.find((item) => item.code === me.level);
  const goal = home.exams.find((item) => item.code === me.exam);
  const days = me.exam_date ? daysLeft(me.exam_date) : -1;

  if (isChoosing)
    return (
      <StartQuestion
        home={home}
        me={me}
        onKeep={() => setIsChoosing(false)}
        onStart={(start) => {
          setIsChoosing(false);
          onStart(start);
        }}
      />
    );

  const rows = home.sections
    .map(({ code, title, topics }) => ({
      href: codePath(code),
      title,
      done: topics.reduce((sum, topic) => sum + topic.answered, 0),
      total: topics.reduce((sum, topic) => sum + topic.total, 0),
    }))
    .filter((row) => row.total > 0);
  if (home.stories.length > 0)
    rows.push({
      href: storiesPath(home),
      title: t("stories"),
      done: home.stories.filter((story) => story.is_completed).length,
      total: home.stories.length,
    });

  return (
    <div className="account-page">
      <BackLink href={HOME} title={t("myWay")} />
      <div className="profile-head">
        <Avatar name={me.name} />
        <div>
          <Title className="screen-title" text={me.name} />
          <p>{me.email}</p>
          <p>{t("memberSince", { date: formatDates(language, me.created_at.slice(0, 10)) })}</p>
        </div>
      </div>

      <section aria-labelledby="profile-way">
        <h2 id="profile-way">{t("levelAndGoal")}</h2>
        <p>{level ? `${level.code}, ${level.title}` : t("levelNotChosen")}</p>
        {goal && (
          <p className="goal">
            {t("goal")} <Link href={codePath(goal.code)}>{goal.title}</Link>
            {days >= 0 && `, ${plural("daysToExam", days)}`}
          </p>
        )}
        <button type="button" className="secondary" onClick={() => setIsChoosing(true)}>
          {t("changeLevel")}
        </button>
      </section>

      <section aria-labelledby="profile-done">
        <h2 id="profile-done">{t("whatIsDone")}</h2>
        <ul className="done-list">
          {rows.map((row) => (
            <li key={row.href}>
              <Link href={row.href}>
                <span>{row.title}</span>
                <span>{t("progress", { answered: row.done, total: row.total })}</span>
                <span
                  className="done-line"
                  aria-hidden="true"
                  style={{ transform: `scaleX(${row.done / row.total})` }}
                />
              </Link>
            </li>
          ))}
        </ul>
        {home.due > 0 && <p>{plural("mistakesDue", home.due)}</p>}
      </section>

      <Link className="quiet" href={SETTINGS}>
        {t("settings")}
      </Link>
    </div>
  );
}
