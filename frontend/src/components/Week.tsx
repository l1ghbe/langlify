import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { useI18n } from "../i18n";

/** The second day is today: the first one is what was done, the rest is what comes back. */
const TODAY = 1;

/** Yesterday, today and five days ahead. A missed day is never scolded, and there is no streak. */
export function Week() {
  const { t, plural, language } = useI18n();
  const activity = useQuery({ queryKey: ["activity"], queryFn: api.activity, staleTime: 0 });
  // An extra: without it the screen works as well.
  if (!activity.data) return <div className="week" aria-hidden="true" />;
  const days = activity.data;
  const name = (date: string, weekday: "short" | "long") =>
    new Intl.DateTimeFormat(language, { weekday, timeZone: "UTC" }).format(new Date(date));
  const ahead = days.findIndex((day, index) => index > TODAY && day.due > 0);
  const next = days[ahead];
  return (
    <div className="week">
      <ol aria-label={t("week")}>
        {days.map(({ date, answers, due }, index) => (
          <li
            key={date}
            aria-current={index === TODAY ? "date" : undefined}
            data-kind={index > TODAY ? (due ? "due" : "empty") : answers ? "done" : "empty"}
          >
            <span aria-hidden="true">{name(date, "short")}</span>
            {index > TODAY && due > 0 && <b aria-hidden="true">{due}</b>}
            <span className="visually-hidden">
              {name(date, "long")}:{" "}
              {index > TODAY ? plural("phrases", due) : plural("answers", answers)}
            </span>
          </li>
        ))}
      </ol>
      <p>
        {next
          ? `${ahead === TODAY + 1 ? t("tomorrow") : name(next.date, "long")}: ${plural("phrases", next.due)}`
          : t("weekEmpty")}
      </p>
    </div>
  );
}
