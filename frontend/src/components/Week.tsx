import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { useI18n } from "../i18n";

/** The last seven days. It shows what was done and never scolds for a day that was missed. */
export function Week() {
  const { t, plural, language } = useI18n();
  const activity = useQuery({ queryKey: ["activity"], queryFn: api.activity, staleTime: 0 });
  // An extra: without it the screen works as well.
  if (!activity.data) return <div className="week" aria-hidden="true" />;
  const days = activity.data;
  const answers = days.reduce((sum, day) => sum + day.answers, 0);
  const name = (date: string, weekday: "short" | "long") =>
    new Intl.DateTimeFormat(language, { weekday, timeZone: "UTC" }).format(new Date(date));
  return (
    <div className="week">
      <ol aria-label={t("week")}>
        {days.map(({ date, answers: count }) => (
          <li key={date} data-size={count === 0 ? 0 : count < 10 ? 1 : count < 25 ? 2 : 3}>
            <span aria-hidden="true">{name(date, "short")}</span>
            <span className="visually-hidden">
              {name(date, "long")}: {plural("answers", count)}
            </span>
          </li>
        ))}
      </ol>
      <p>{answers ? plural("weekAnswers", answers) : t("weekEmpty")}</p>
    </div>
  );
}
