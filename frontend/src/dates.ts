import type { Language } from "./i18n";

const DAY = 24 * 60 * 60 * 1000;

/** A date without time: "2027-03-06" is the same day in every time zone. */
const toDay = (date: string) => new Date(`${date}T00:00:00Z`);

/** Full days from the user's today. Negative: the day has passed. */
export function daysLeft(date: string, now = new Date()): number {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((toDay(date).getTime() - today) / DAY);
}

export function formatDates(language: Language, first: string, last = first): string {
  const format = new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return format.formatRange(toDay(first), toDay(last));
}
