import { expect, test } from "vitest";
import { createTranslator } from "./i18n";
import en from "./locales/en.json";
import ru from "./locales/ru.json";

test("both languages have the same texts", () => {
  expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
});

test("Russian plural forms", () => {
  const { plural } = createTranslator("ru");
  expect([1, 3, 5, 21].map((count) => plural("left", count))).toEqual([
    "Осталась 1 фраза",
    "Осталось 3 фразы",
    "Осталось 5 фраз",
    "Осталась 21 фраза",
  ]);
});
