import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, type HomeData, type LevelPage } from "../api/client";
import { TargetLanguageContext } from "../targetLanguage";
import { LevelScreen } from "./LevelScreen";
import { LevelTest } from "./LevelTest";

const level = { code: "A1", title: "Самое нужное", about: "", start: "", stages: [], has_page: true };
const topic = {
  code: "pl.case.genitive",
  name: "dopełniacz",
  title: "Нет чего?",
  example: { text: "", translation: "" },
  parts: [],
  total: 10,
  answered: 0,
  due: 0,
};
const home: HomeData = {
  language: "pl",
  letters: "",
  has_glossary: false,
  due: 0, due_now: 0, checkpoint: null,
  next_topic: null,
  levels: [level],
  exams: [],
  sections: [
    { code: "pl.case", title: "", about: "", has_comparison: false, has_sheet: false, has_tenses: false, topics: [topic] },
  ],
  stories: [],
  keys: { found: 0, total: 0 },
  hook: null,
  plan: [],
};
const question = (id: string, prompt: string | null, options: string[]) => ({
  id,
  text: prompt ? "" : `Pytanie ${id}`,
  prompt,
  options,
});
const page: LevelPage = {
  code: "A1",
  title: "Самое нужное",
  about: "О себе.",
  beyond: "Говори вслух.",
  pass_percent: 50,
  groups: [
    {
      title: "Грамматика",
      items: [
        { text: "падежи", example: "Nie mam czasu.", topics: ["pl.case.genitive"], stories: [] },
        { text: "погода", example: "Pada.", topics: [], stories: [] },
      ],
    },
  ],
  links: [],
  prompts: [],
  areas: [
    {
      code: "grammar",
      title: "Формы",
      is_heard: false,
      questions: 1,
      tasks: [{ id: "t", title: "Выбери", lines: [], questions: [question("a", null, ["czas", "czasu"])] }],
    },
    {
      code: "situations",
      title: "Что сказать",
      is_heard: false,
      questions: 1,
      tasks: [{ id: "t", title: "Фраза", lines: [], questions: [question("b", "Хочешь заплатить.", ["Rachunek", "Menu"])] }],
    },
  ],
  latest: null,
};
const taken: LevelPage = {
  ...page,
  latest: {
    taken_at: "2026-12-23T10:00:00Z",
    to_repeat: ["pl.case.genitive"],
    areas: [
      { code: "grammar", right: 0, answers: { "t/a": "czas" }, results: [{ id: "t/a", is_right: false, answer: "czasu", why: "Нет чего?" }] },
      { code: "situations", right: 1, answers: { "t/b": "Rachunek" }, results: [{ id: "t/b", is_right: true, answer: "Rachunek", why: "Счёт." }] },
    ],
  },
};

const show = (screenOf: typeof LevelTest) => {
  const Screen = screenOf;
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TargetLanguageContext value="pl">
        <Screen level={level} home={home} />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.spyOn(api, "level").mockResolvedValue(page);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("parts go one after another, and the result says what to repeat", async () => {
  const take = vi.spyOn(api, "takeLevelTest").mockResolvedValue(taken);
  show(LevelTest);
  fireEvent.click(await screen.findByLabelText("czas"));
  fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
  expect(screen.getByText("Хочешь заплатить.")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Rachunek"));
  fireEvent.click(screen.getByRole("button", { name: "Узнать результат" }));

  expect(await screen.findByRole("heading", { name: "Результат" })).toBeTruthy();
  expect(take.mock.lastCall).toEqual([
    "A1",
    { grammar: { "t/a": "czas" }, situations: { "t/b": "Rachunek" } },
  ]);
  // One weak part is enough, even if the other one is perfect.
  expect(screen.getByText(/До A1 пока не хватает/)).toBeTruthy();
  expect(screen.getByRole("link", { name: /dopełniacz/ })).toBeTruthy();
});

test("a reload in the middle keeps the answers", async () => {
  const { unmount } = show(LevelTest);
  fireEvent.click(await screen.findByLabelText("czasu"));
  fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
  unmount();
  show(LevelTest);
  fireEvent.click(await screen.findByRole("button", { name: "Назад" }));
  expect(screen.getByLabelText<HTMLInputElement>("czasu").checked).toBe(true);
});

test("the page shows what is taught and what is not", async () => {
  show(LevelScreen);
  expect((await screen.findByRole("link", { name: "dopełniacz" })).getAttribute("href")).toBe(
    "/pl/case/genitive",
  );
  expect(screen.getByText("Темы пока нет")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Пройти тест" }).getAttribute("href")).toBe(
    "/pl/level/a1/test",
  );
});
