import { useQuery } from "@tanstack/react-query";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { api, type Plan } from "../api/client";
import { useI18n } from "../i18n";
import { Link, TODAY } from "../router";
import { useTargetLanguage } from "../targetLanguage";

/** The second day is today: the first one is what was done, the rest is what comes back. */
const NOW = 1;

type Day = Plan["days"][number];

function useDayName() {
  const { t, language } = useI18n();
  const format = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
      ...options,
      timeZone: "UTC",
    }).format(new Date(date));
  return {
    format,
    name: (day: Day, index: number) => {
      const near = ([t("yesterday"), t("planToday"), t("tomorrow")] as const)[index];
      return near ?? format(day.date, { weekday: "long" });
    },
  };
}

function Topics({ names }: { names: string[] }) {
  const language = useTargetLanguage();
  return (
    <ul className="day-topics" lang={language}>
      {names.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  );
}

interface PanelProps {
  day: Day;
  index: number;
  goal: number;
  portion: number;
  onClose: () => void;
}

/** One day in words: on the right of a wide screen, at the bottom of a phone. */
function DayPanel({ day, index, goal, portion, onClose }: PanelProps) {
  const { t, plural } = useI18n();
  const { name, format } = useDayName();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const closeOutside = (event: MouseEvent) => {
    // The panel has no padding of its own, so only the backdrop is the dialog itself.
    if (event.target === dialog.current) dialog.current?.close();
  };
  const kept = day.due - day.mistakes;
  return (
    <dialog
      ref={dialog}
      className="day-panel"
      aria-labelledby="day"
      onClose={onClose}
      onClick={closeOutside}
    >
      <div>
        <h2 id="day">{name(day, index)}</h2>
        <p className="day-date">{format(day.date, { day: "numeric", month: "long" })}</p>
        {index <= NOW && (
          <section>
            <h3>{plural("dayDone", day.done)}</h3>
            {index === NOW && (
              <>
                <progress
                  className="story-progress"
                  aria-hidden="true"
                  value={Math.min(day.done, goal)}
                  max={goal}
                />
                <p>{t(day.done < goal ? "dayGoal" : "dayReached", { goal })}</p>
              </>
            )}
            <Topics names={day.done_topics} />
          </section>
        )}
        {index >= NOW && day.due > 0 && (
          <section>
            <h3>{plural("planRepeat", day.due)}</h3>
            <p>
              {day.mistakes === 0
                ? t("planKept")
                : kept === 0
                  ? t("planMistakes")
                  : t("planBoth", { mistakes: day.mistakes, kept })}
            </p>
            {day.due > portion && <p>{t("planPortion", { count: portion })}</p>}
            <Topics names={day.due_topics} />
            {index === NOW && (
              <Link className="primary" href={TODAY}>
                {t("repeatMistakes")}
              </Link>
            )}
          </section>
        )}
        {index > NOW && day.due === 0 && <p>{t("dayFree")}</p>}
        {index >= NOW && <p className="day-why">{t("planWhy")}</p>}
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
          {t("close")}
        </button>
      </div>
    </dialog>
  );
}

/** Yesterday, today and five days ahead. A missed day is never scolded, and there is no streak. */
export function Week() {
  const { t, plural } = useI18n();
  const { name, format } = useDayName();
  const plan = useQuery({ queryKey: ["plan"], queryFn: api.plan, staleTime: 0 });
  const [open, setOpen] = useState<number | null>(null);
  // An extra: without it the screen works as well.
  if (!plan.data) return <div className="week" aria-hidden="true" />;
  const { days, goal, portion } = plan.data;
  const ahead = days.findIndex((day, index) => index > NOW && day.due > 0);
  const next = days[ahead];
  const shown = open === null ? undefined : days[open];
  return (
    <div className="week">
      <ol aria-label={t("week")}>
        {days.map((day, index) => (
          <li key={day.date}>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-current={index === NOW ? "date" : undefined}
              data-kind={index > NOW ? (day.due ? "due" : "empty") : day.done ? "done" : "empty"}
              onClick={() => setOpen(index)}
            >
              <span aria-hidden="true">{format(day.date, { weekday: "short" })}</span>
              {index > NOW && day.due > 0 && <b aria-hidden="true">{day.due}</b>}
              <span className="visually-hidden">
                {name(day, index)}:{" "}
                {index > NOW ? plural("planRepeat", day.due) : plural("dayDone", day.done)}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p>
        {next ? `${name(next, ahead)}: ${plural("weekRepeat", next.due)}` : t("weekEmpty")}
      </p>
      {open !== null && shown && (
        <DayPanel day={shown} index={open} goal={goal} portion={portion} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
