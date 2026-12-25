import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, type Plan as PlanData } from "../api/client";
import { daysLeft } from "../dates";
import { useI18n } from "../i18n";
import { useTargetLanguage } from "../targetLanguage";

/** Two names tell what the day is about. */
const NAMES = 2;
/** More rows would push the roadmap away on a phone. */
const DAYS = 3;

function Day({ day }: { day: PlanData["days"][number] }) {
  const { t, plural, language } = useI18n();
  const target = useTargetLanguage();
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
      ...options,
      timeZone: "UTC",
    }).format(new Date(day.date));
  const kept = day.phrases - day.mistakes;
  const more = day.topics.length - NAMES;
  return (
    <li>
      <p className="plan-day">
        <b>{daysLeft(day.date) === 1 ? t("tomorrow") : format({ weekday: "long" })}</b>
        <span>{format({ day: "numeric", month: "long" })}</span>
      </p>
      <p className="plan-what">
        <b>{plural("planRepeat", day.phrases)}</b>
        <span>
          {day.mistakes === 0
            ? t("planKept")
            : kept === 0
              ? t("planMistakes")
              : t("planBoth", { mistakes: day.mistakes, kept })}
        </span>
        <span className="plan-topics">
          <span lang={target}>{day.topics.slice(0, NAMES).join("; ")}</span>
          {more > 0 && ` ${t("planMore", { count: more })}`}
        </span>
      </p>
    </li>
  );
}

/** What is done today, what comes back later and why. No streak, and a missed day is never scolded. */
export function Plan() {
  const { t } = useI18n();
  const plan = useQuery({ queryKey: ["plan"], queryFn: api.plan, staleTime: 0 });
  const [isLong, setIsLong] = useState(false);
  // An extra: without it the screen works as well.
  if (!plan.data) return <div className="plan" aria-hidden="true" />;
  const { done, goal, days } = plan.data;
  return (
    <section className="plan" aria-labelledby="plan">
      <h2 id="plan">{t("plan")}</h2>
      <p className="plan-today">
        <b>{t("planToday")}</b> {t(done < goal ? "planDone" : "planReached", { done, goal })}
      </p>
      <progress className="story-progress" aria-hidden="true" value={Math.min(done, goal)} max={goal} />
      {days.length > 0 && (
        <ol>
          {(isLong ? days : days.slice(0, DAYS)).map((day) => (
            <Day key={day.date} day={day} />
          ))}
        </ol>
      )}
      {days.length > DAYS && (
        <button
          type="button"
          className="quiet"
          aria-expanded={isLong}
          onClick={() => setIsLong(!isLong)}
        >
          {t(isLong ? "planLess" : "planAll", { count: days.length })}
        </button>
      )}
      <p className="plan-why">{t("planWhy")}</p>
    </section>
  );
}
