import { expect, test } from "vitest";
import { daysLeft, formatDates } from "./dates";

test("days are counted by the calendar, not by hours", () => {
  expect(daysLeft("2027-03-06", new Date(2027, 2, 5, 23, 59))).toBe(1);
  expect(daysLeft("2027-03-06", new Date(2027, 2, 6, 0, 1))).toBe(0);
  expect(daysLeft("2027-03-06", new Date(2027, 2, 7, 12))).toBe(-1);
  // Over the change to summer time.
  expect(daysLeft("2027-04-24", new Date(2027, 2, 6, 12))).toBe(49);
});

test("two days of one month are written together", () => {
  expect(formatDates("ru", "2027-03-06", "2027-03-07")).toMatch(/^6.7 марта 2027/);
  expect(formatDates("en", "2027-03-06")).toBe("6 March 2027");
});
