import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, type HomeData, type Rule } from "./api/client";
import { PhoneHome } from "./components/PhoneHome";
import { RulePage } from "./components/RulePage";
import { createTranslator, I18nContext } from "./i18n";
import { placesByCode } from "./map";

const counts = { total: 10, answered: 4, due: 0, more: 0, more_answered: 0 };
const part = { ...counts, code: "pl.case.accusative", level: "A1", title: null };
const home = {
  language: "pl",
  due: 3,
  next_topic: { code: part.code, name: "biernik", is_started: true },
  levels: [
    { code: "A1", title: "Самое нужное", about: "", start: "", has_page: false, stages: [{ title: "Познакомиться", parts: [part.code] }] },
  ],
  exams: [],
  stories: [],
  keys: { found: 0, total: 0 },
  hook: null,
  plan: [
    { language: "pl", level: "A1", done: 0, due: 3, due_now: 3, due_topics: ["biernik"], next_topic: null, is_level_done: false, is_enough: false },
  ],
  checkpoint: null,
  sections: [
    {
      code: "pl.cases",
      topics: [
        { ...counts, code: part.code, name: "biernik", title: "Пью что?", example: { text: "Piję kaw[ę].", translation: "Я пью кофе." }, parts: [part] },
      ],
    },
  ],
} as unknown as HomeData;

const rule = {
  kind: "rule",
  name: "biernik",
  title: "Винительный падеж",
  idea: { text: "Действие попадает в слово.", example: { text: "Piję kaw[ę].", translation: "Я пью кофе." } },
  when: [],
  signals: [],
  singular: [],
  plural: [],
  verbs: [],
  tables: [],
  traps: [{ text: "Мужчины на -a", example: { text: "Widzę kolegę.", translation: "Вижу приятеля." } }],
  phrases: [],
} as unknown as Rule;

const show = (node: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nContext value={createTranslator("ru")}>{node}</I18nContext>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("the phone home has the phrase as its title and one button to go on", () => {
  show(
    <PhoneHome home={home} me={{ level: "A1" } as never} places={placesByCode(home)} checkpoint={null} goal={null} onChoose={() => {}} onLearn={() => {}} />,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Piję kawę");
  expect(screen.getByRole("link", { name: "Продолжить, ещё 6" }).getAttribute("href")).toBe("/pl/case/accusative/practice");
  expect(screen.getByRole("link", { name: /Повторить 3 фразы.*biernik/ }).getAttribute("href")).toBe("/today");
});

test("the parts of a rule are tabs, and the arrows move between them", async () => {
  vi.spyOn(api, "rule").mockResolvedValue(rule);
  show(<RulePage skillCode="pl.case.accusative" />);
  const tabs = within(await screen.findByRole("tablist"));
  expect(screen.queryByText("Вижу приятеля.")).toBeNull();
  await userEvent.click(tabs.getByRole("tab", { name: "Суть" }));
  await userEvent.keyboard("{ArrowLeft}");
  expect(tabs.getByRole("tab", { name: "Ловушки" }).getAttribute("aria-selected")).toBe("true");
  expect(screen.getByRole("tabpanel").textContent).toContain("Widzę kolegę");
});
