import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { api, type ExamPage, type HomeData } from "./api/client";
import { forgetDrafts } from "./device";

const part = (code: string, level = "A1", total = 10, answered = 0) => ({
  code,
  level,
  title: `Часть ${level}`,
  total,
  answered,
  due: 0,
  more: 12,
  more_answered: 0,
});

const topic = (code: string, name: string, parts = [part(code)]) => ({
  code,
  name,
  title: `Вопрос ${name}`,
  example: { text: "Piję kaw[ę].", translation: "Я пью кофе." },
  parts,
  total: parts.reduce((sum, item) => sum + item.total, 0),
  answered: parts.reduce((sum, item) => sum + item.answered, 0),
  due: 0,
});

const level = (code: string, parts: string[]) => ({
  code,
  title: `Уровень ${code}`,
  about: "Сможешь",
  start: `Начать с ${code}`,
  stages: [{ title: `Этап ${code}`, parts }],
  has_page: false,
});

const home: HomeData = {
  language: "pl",
  letters: "ąę",
  has_glossary: false,
  due: 0,
  due_now: 0,
  checkpoint: null,
  next_topic: { code: "pl.case.genitive", name: "dopełniacz", is_started: false },
  levels: [
    level("A1", ["pl.case.accusative", "pl.case.genitive"]),
    level("A2", ["pl.case.dative", "pl.case.genitive.a2"]),
  ],
  exams: [
    { code: "pl.exam.b1", level: "A2", title: "Экзамен B1", start: "Готовлюсь к экзамену B1", practice: [], tests: [] },
  ],
  stories: [],
  keys: { found: 0, total: 2 },
  hook: null,
  plan: [
    {
      language: "pl",
      level: "A1",
      done: 4,
      due: 0,
      due_now: 0,
      due_topics: [],
      next_topic: { topic: "pl.case.genitive", name: "dopełniacz", level: "A1", has_parts: true, is_started: false, left: 10 },
      is_level_done: false,
      is_enough: false,
    },
    {
      language: "de",
      level: "A2",
      done: 0,
      due: 33,
      due_now: 20,
      due_topics: ["Präsens", "Zahlen"],
      next_topic: { topic: "de.verb.perfekt", name: "Perfekt", level: "A2", has_parts: false, is_started: true, left: 7 },
      is_level_done: false,
      is_enough: false,
    },
  ],
  sections: [
    {
      code: "pl.cases",
      title: "Падежи",
      about: "Окончания",
      has_comparison: false,
      has_sheet: false,
      has_tenses: false,
      topics: [
        topic("pl.case.genitive", "dopełniacz", [
          part("pl.case.genitive"),
          part("pl.case.genitive.a2", "A2"),
        ]),
        topic("pl.case.accusative", "biernik", [part("pl.case.accusative", "A1", 10, 4)]),
        topic("pl.case.dative", "celownik", [part("pl.case.dative", "A2", 0)]),
      ],
    },
  ],
};

const me = {
  product_name: "Langlify",
  base_language: "ru" as const,
  ui_language: "ru" as const,
  target_language: "pl" as string | null,
  level: "A1",
  exam: null as string | null,
  exam_date: null as string | null,
  name: "Аня",
  email: "anna@example.com",
  has_password: true,
  created_at: "2026-12-22T10:00:00Z",
};

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  window.scrollTo = vi.fn();
  vi.spyOn(api, "me").mockResolvedValue(me);
  vi.spyOn(api, "languages").mockResolvedValue([
    { code: "pl", name: "polski", title: { ru: "Польский", en: "Polish" }, hello: "Cześć!", about: { ru: "От букв", en: "From letters" }, flag: { direction: "rows", bands: [{ color: "#FFFFFF", size: 1 }, { color: "#D4213D", size: 1 }] }, fact: { ru: "Родной для 40 миллионов", en: "40 million people" } },
    { code: "de", name: "Deutsch", title: { ru: "Немецкий", en: "German" }, hello: "Hallo!", about: { ru: "Начало", en: "The start" }, flag: { direction: "rows", bands: [{ color: "#000000", size: 1 }, { color: "#DD0000", size: 1 }] }, fact: { ru: "Самый частый в ЕС", en: "Most common in the EU" } },
  ]);
  vi.spyOn(api, "home").mockResolvedValue(home);
  vi.spyOn(api, "due").mockResolvedValue([]);
  vi.spyOn(api, "rule").mockImplementation(async (code) => ({
    kind: "words",
    name: `Правило ${code}`,
    title: "",
    about: "",
    phrases: [],
    words: [],
  }));
  vi.spyOn(api, "skill").mockImplementation(async (code) => ({
    code,
    level: "A1",
    title: `Тема ${code}`,
    exercises: [
      {
        id: code,
        skill: code,
        topic: code,
        kind: "ending",
        page: "rule",
        is_translation_hidden: false,
        state: "due",
        before: "Piję kaw",
        after: ".",
        options: ["a", "ę"],
        say: null,
        tiles: [],
        wrong: null,
        hint: null,
        translation: "Я пью кофе.",
      },
    ],
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const renderApp = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <App />
    </QueryClientProvider>,
  );

test("a topic opens from the home screen, and the name of the app leads back", async () => {
  renderApp();
  await userEvent.click(await screen.findByRole("link", { name: /biernik.*4 из 10/ }));
  // A topic that has been started opens its rule as well, never the phrases at once.
  expect(await screen.findByText(/Правило pl.case.accusative/)).toBeTruthy();
  expect(window.location.pathname).toBe("/pl/case/accusative");
  await userEvent.click(screen.getByRole("link", { name: "Продолжить: осталось 6 фраз" }));
  expect(await screen.findByText("Тема pl.case.accusative")).toBeTruthy();
  expect(window.location.pathname).toBe("/pl/case/accusative/practice");
  expect(document.title).toBe("biernik · Langlify");

  await userEvent.click(screen.getByRole("link", { name: "Langlify" }));
  expect(await screen.findByRole("heading", { name: "Часть A1" })).toBeTruthy();
  // The progress is read again.
  expect(vi.mocked(api.home).mock.calls.length).toBeGreaterThan(1);
});

test("a topic that is not written yet is visible, but cannot be opened", async () => {
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: /^A2/ }));
  expect(screen.getByText("celownik")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /celownik/ })).toBeNull();
  cleanup();

  window.history.replaceState(null, "", "/pl/case/dative");
  renderApp();
  expect(await screen.findByText(/Такой страницы нет/)).toBeTruthy();
});

test("an address opens its screen, and the back button works", async () => {
  window.history.replaceState(null, "", "/pl/case/genitive/a1");
  renderApp();
  expect(await screen.findByText(/Правило pl.case.genitive/)).toBeTruthy();
  await userEvent.click(screen.getByRole("link", { name: "Langlify" }));
  await screen.findByRole("heading", { name: "Часть A1" });
  window.history.back();
  expect(await screen.findByText(/Правило pl.case.genitive/)).toBeTruthy();
});

test("today offers repetition first, then the next topic", async () => {
  renderApp();
  const next = await screen.findByRole("link", { name: "Начать" });
  expect(next.getAttribute("href")).toBe("/pl/case/genitive/a1");
  cleanup();

  vi.spyOn(api, "home").mockResolvedValue({ ...home, due: 2, due_now: 2 });
  renderApp();
  expect(await screen.findByRole("heading", { name: "Повторить 2 фразы" })).toBeTruthy();
  await userEvent.click(screen.getByRole("link", { name: "Начать повторение" }));
  expect(await screen.findByText("Повторять пока нечего.")).toBeTruthy();
});

test("after the last topic of a level home leads to its test and then to the next level", async () => {
  const levels = home.levels.map((item) => ({ ...item, has_page: true }));
  vi.spyOn(api, "home").mockResolvedValue({ ...home, levels, checkpoint: { kind: "test", level: "A1" } });
  renderApp();
  expect(await screen.findByRole("heading", { name: "Проверь свой A1" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Пройти тест" }).getAttribute("href")).toBe("/pl/level/a1/test");
  // The test is an offer: there is always a way past it.
  expect(screen.getByRole("link", { name: "Пока дальше: dopełniacz" })).toBeTruthy();
  cleanup();

  vi.spyOn(api, "home").mockResolvedValue({ ...home, levels, checkpoint: { kind: "next", level: "A2" } });
  const setStart = vi.spyOn(api, "setStart").mockResolvedValue({ ...me, level: "A2" });
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: "Перейти на A2" }));
  expect(setStart.mock.calls[0]?.[0]).toEqual({ level: "A2", exam: null });
});

test("a tab opens its section, and a topic with several parts shows them by level", async () => {
  renderApp();
  const tab = await screen.findByRole("link", { name: "Падежи" });
  expect(tab.getAttribute("aria-current")).toBeNull();
  await userEvent.click(tab);
  expect(await screen.findByRole("heading", { name: "Падежи" })).toBeTruthy();
  expect(window.location.pathname).toBe("/pl/cases");
  expect(tab.getAttribute("aria-current")).toBe("page");
  // The tab is still there, so the keyboard stays on it.
  expect(document.activeElement).toBe(tab);

  await userEvent.click(screen.getByRole("link", { name: /dopełniacz/ }));
  await userEvent.click(await screen.findByRole("link", { name: /A2.*Часть A2/ }));
  expect(window.location.pathname).toBe("/pl/case/genitive/a2");
  expect(await screen.findByText(/Правило pl.case.genitive.a2/)).toBeTruthy();
  await userEvent.click(screen.getByRole("link", { name: "К фразам" }));
  expect(api.skill).toHaveBeenCalledWith("pl.case.genitive.a2");
  // Nothing distracts from practice.
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("the first visit asks where to start, and that level opens", async () => {
  vi.spyOn(api, "me").mockResolvedValue({ ...me, level: null });
  vi.spyOn(api, "home").mockResolvedValue({ ...home, next_topic: null });
  const setStart = vi.spyOn(api, "setStart").mockResolvedValue({ ...me, level: "A2" });
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: /Начать с A2/ }));
  expect(setStart.mock.calls[0]?.[0]).toEqual({ level: "A2", exam: null });

  const chosen = await screen.findByRole("button", { name: /^A2.*твой уровень/ });
  expect(chosen.getAttribute("aria-pressed")).toBe("true");
  // Only one level is on the screen.
  expect(screen.getByRole("heading", { name: "Уровень A2" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Уровень A1" })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: /^A1/ }));
  expect(screen.getByRole("heading", { name: "Уровень A1" })).toBeTruthy();
  expect(screen.queryByRole("heading", { name: "Уровень A2" })).toBeNull();
});

test("an exam is a goal: it is chosen apart from the levels and shown above the roadmap", async () => {
  const setStart = vi
    .spyOn(api, "setStart")
    .mockResolvedValue({ ...me, level: "A2", exam: "pl.exam.b1" });
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: "Сменить уровень или цель" }));
  await userEvent.click(screen.getByRole("button", { name: "Готовлюсь к экзамену B1" }));
  expect(setStart.mock.calls[0]?.[0]).toEqual({ level: "A2", exam: "pl.exam.b1" });
  expect(await screen.findByText("Цель:")).toBeTruthy();
});

test("another level keeps the exam, and the question can be left without an answer", async () => {
  const goal = { ...me, level: "A2", exam: "pl.exam.b1", exam_date: "2999-03-06" };
  vi.spyOn(api, "me").mockResolvedValue(goal);
  const setStart = vi.spyOn(api, "setStart").mockResolvedValue({ ...goal, level: "A1" });
  renderApp();
  const change = { name: "Сменить уровень или цель" };
  await userEvent.click(await screen.findByRole("button", change));
  expect(screen.getByRole("button", { name: /^A2/ }).getAttribute("aria-pressed")).toBe("true");
  await userEvent.click(screen.getByRole("button", { name: /Оставить как есть/ }));
  expect(setStart).not.toHaveBeenCalled();

  await userEvent.click(await screen.findByRole("button", change));
  await userEvent.click(screen.getByRole("button", { name: /^A1/ }));
  expect(setStart.mock.calls[0]?.[0]).toEqual({ level: "A1", exam: "pl.exam.b1" });

  await userEvent.click(await screen.findByRole("button", change));
  await userEvent.click(screen.getByRole("button", { name: "Убрать цель" }));
  expect(setStart.mock.calls[1]?.[0]).toEqual({ level: "A1", exam: null });
});

const examPage: ExamPage = {
  title: "Экзамен B1",
  about: "Пять частей",
  checked_on: "2026-12-22",
  notice: "Правила могут измениться",
  written_minutes: 190,
  oral_minutes: 15,
  pass_percent: 50,
  sessions: [
    { first: "2020-03-07", last: "2020-03-08" },
    { first: "2999-03-06", last: "2999-03-07" },
  ],
  parts: [
    { code: "grammar", name: "poprawność", title: "Грамматика", minutes: 45, points: 30, about: "", has_practice: false },
  ],
  groups: [
    {
      title: "Падежи",
      items: ["pl.case.genitive", "pl.case.accusative", "pl.case.dative"].map((code) => ({
        topic: code,
        title: null,
        example: null,
        topics: [],
      })),
    },
    {
      title: "Ещё",
      items: [{ topic: null, title: "Числительные", example: "Mam dwie siostry.", topics: [] }],
    },
  ],
  links: [{ title: "Примеры", url: "https://example.com/" }],
};

test("the exam tab shows what is asked, and what is done of it", async () => {
  window.history.replaceState(null, "", "/pl/exam/b1");
  vi.spyOn(api, "exam").mockResolvedValue(examPage);
  vi.spyOn(api, "home").mockResolvedValue({
    ...home,
    sections: home.sections.map((section) => ({
      ...section,
      topics: section.topics.map((item) =>
        item.code === "pl.case.accusative"
          ? topic(item.code, item.name, [part(item.code, "A1", 10, 10)])
          : item,
      ),
    })),
  });
  renderApp();
  expect(await screen.findByRole("heading", { name: "Экзамен B1" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Экзамен B1" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByText("Правила могут измениться")).toBeTruthy();
  expect(screen.getByText("Пройдено 1 из 3")).toBeTruthy();
  expect(screen.getByRole("link", { name: /biernik/ }).getAttribute("href")).toBe(
    "/pl/case/accusative",
  );
  // Asked at the exam, but not written yet: visible, and leads nowhere.
  expect(screen.getByText("celownik")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /celownik/ })).toBeNull();
  expect(screen.getByText("Числительные")).toBeTruthy();
});

test("the date is one of the official ones that are still ahead", async () => {
  window.history.replaceState(null, "", "/pl/exam/b1");
  vi.spyOn(api, "exam").mockResolvedValue(examPage);
  const goal = { exam: "pl.exam.b1", exam_date: "2999-03-06" };
  const setGoal = vi.spyOn(api, "setGoal").mockResolvedValue({ ...me, ...goal });
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: /марта 2999/ }));
  expect(screen.queryByRole("button", { name: /2020/ })).toBeNull();
  expect(setGoal.mock.calls[0]?.[0]).toEqual(goal);
  expect(await screen.findByText(/до экзамена/)).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "Изменить дату" }));
  await userEvent.click(screen.getByRole("button", { name: "Пока не знаю" }));
  expect(setGoal.mock.calls[1]?.[0]).toEqual({ ...goal, exam_date: null });
});

test("a new user chooses a language, and another one can be chosen later", async () => {
  vi.spyOn(api, "me").mockResolvedValue({ ...me, target_language: null, level: null });
  const learn = vi.spyOn(api, "learn").mockResolvedValue({ ...me, level: null });
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: /Польский/ }));
  expect(learn.mock.calls[0]?.[0]).toBe("pl");
  expect(await screen.findByRole("heading", { name: "С чего начнём?" })).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "Аккаунт: Аня" }));
  await userEvent.click(screen.getByRole("link", { name: /Учу:.*Польский/ }));
  expect(window.location.pathname).toBe("/learn");
  learn.mockResolvedValue({ ...me, target_language: "de", level: null });
  await userEvent.click(await screen.findByRole("button", { name: /Немецкий/ }));
  await waitFor(() => expect(window.location.pathname).toBe("/"));
  // The sections of the other language are asked for again.
  expect(vi.mocked(api.home).mock.calls.length).toBeGreaterThan(1);
});

test("a stage opens in the place of another one, and the next step is marked", async () => {
  vi.spyOn(api, "home").mockResolvedValue({
    ...home,
    next_topic: { code: "pl.case.accusative", name: "biernik", is_started: true },
    levels: [
      {
        ...level("A1", []),
        stages: [
          { title: "Кофе", parts: ["pl.case.accusative"] },
          { title: "Чай", parts: ["pl.case.genitive"] },
        ],
      },
    ],
  });
  renderApp();
  const first = await screen.findByRole("button", { name: /Кофе/ });
  expect(first.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("link", { name: /biernik.*Дальше/ })).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: /Чай/ }));
  expect(first.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("link", { name: /biernik.*Дальше/ })).toBeNull();
});

test("a phone has four links, and all sections are behind one of them", async () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width"),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  renderApp();
  await userEvent.click(await screen.findByRole("link", { name: "Темы" }));
  expect(screen.getAllByRole("navigation")).toHaveLength(1);
  await userEvent.click(screen.getByRole("link", { name: /Падежи/ }));
  expect(window.location.pathname).toBe("/pl/cases");
  expect(screen.getByRole("link", { name: "Темы" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "← Темы" })).toBeTruthy();
  vi.unstubAllGlobals();
});

test("a long section opens on the level of the user", async () => {
  const many = Array.from({ length: 13 }, (_, number) =>
    topic(`pl.words.w${number}`, `słowo${number}`, [
      part(`pl.words.w${number}`, number < 5 ? "A1" : "A2"),
    ]),
  );
  vi.spyOn(api, "home").mockResolvedValue({
    ...home,
    sections: [{ ...home.sections[0]!, topics: [...home.sections[0]!.topics, ...many] }],
  });
  window.history.replaceState(null, "", "/pl/cases");
  renderApp();
  expect(await screen.findByRole("link", { name: /słowo4/ })).toBeTruthy();
  expect(screen.queryByRole("link", { name: /słowo5/ })).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "A2" }));
  expect(screen.getByRole("link", { name: /słowo5/ })).toBeTruthy();
  expect(screen.queryByRole("link", { name: /słowo4/ })).toBeNull();
});

test("the plan says what to do today in every language, and opens it there", async () => {
  const learn = vi.spyOn(api, "learn").mockResolvedValue({ ...me, target_language: "de", level: "A2" });
  renderApp();
  const plan = await screen.findByRole("region", { name: "План на сегодня" });
  const [polish, german] = within(plan).getAllByRole("heading", { level: 3 }).map((title) => title.parentElement as HTMLElement);
  expect(polish?.textContent).toContain("dopełniaczНовая тема");
  expect(polish?.textContent).toContain("Сегодня пройдено 4 фразы");
  // The open language has links. The address names the level of a topic with several parts.
  expect(within(polish as HTMLElement).getByRole("link").getAttribute("href")).toBe("/pl/case/genitive/a1");

  expect(german?.textContent).toContain("НемецкийA2");
  expect(german?.textContent).toContain("Повторить 20 фразPräsens · Zahlen");
  await userEvent.click(within(german as HTMLElement).getByRole("button", { name: /Perfekt.*Осталось 7 фраз/ }));
  expect(learn.mock.calls[0]?.[0]).toBe("de");
  await waitFor(() => expect(window.location.pathname).toBe("/de/verb/perfekt/practice"));
});

test("the plan has an end, and a new user has none", async () => {
  const [polish] = home.plan;
  vi.spyOn(api, "home").mockResolvedValue({ ...home, plan: polish ? [{ ...polish, done: 15, is_enough: true }] : [] });
  const { unmount } = renderApp();
  expect(await screen.findByText(/На сегодня хватит/)).toBeTruthy();
  unmount();
  vi.spyOn(api, "home").mockResolvedValue({ ...home, plan: [] });
  renderApp();
  expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
  expect(screen.queryByText("План на сегодня")).toBeNull();
});

test("practice leads on to the next topic", async () => {
  renderApp();
  await screen.findByText("План на сегодня");
  await userEvent.click(screen.getByRole("link", { name: /biernik.*4 из 10/ }));
  expect((await screen.findByRole("link", { name: "← Падежи" })).getAttribute("href")).toBe(
    "/pl/cases",
  );
  await userEvent.click(screen.getByRole("link", { name: /Продолжить: / }));
  // From the phrases, back is the rule.
  expect((await screen.findByRole("link", { name: "← Правило" })).getAttribute("href")).toBe(
    "/pl/case/accusative",
  );
  vi.spyOn(api, "answer").mockResolvedValue({
    verdict: "correct",
    accepted: "ę",
    solution: "Piję kawę.",
    reason: "Пью что?",
    returns_in_days: null,
  });
  await userEvent.click(screen.getByRole("button", { name: "ę" }));
  await userEvent.click(await screen.findByRole("button", { name: "Закончить" }));
  const next = await screen.findByRole("link", { name: "Дальше: Часть A1 dopełniacz" });
  // The next topic is an offer, not the only way out.
  expect(screen.getByRole("link", { name: "На главный экран" }).getAttribute("href")).toBe("/");
  expect(next.getAttribute("href")).toBe("/pl/case/genitive/a1");
});

test("a key is guessed from three pairs, and the rule comes after the guess", async () => {
  const found = (sign: string, answer: string) => ({
    sign,
    title: `Правило ${sign}`,
    answer,
    rule: "Почему",
    limit: "Где не работает",
    exceptions: [{ word: "b[łą]d", meaning: "ошибка" }],
    opens: [{ word: "d[ą]b", meaning: "д[у]б" }],
  });
  const key = (code: string) => ({
    code,
    pairs: [{ word: "r[ę]ka", meaning: "р[у]ка" }],
    word: `m[ą]ż${code}`,
    options: ["муж", "мышь"],
    found: null,
  });
  vi.spyOn(api, "keys").mockResolvedValue([key("1"), key("2")]);
  const guess = vi
    .spyOn(api, "guessKey")
    .mockResolvedValue({ is_right: false, found: found("ą", "муж") });
  renderApp();
  const user = userEvent.setup();
  await user.click(await screen.findByRole("link", { name: /Ключи языка/ }));
  expect(window.location.pathname).toBe("/pl/keys");
  expect(screen.queryByText("Почему")).toBeNull();
  await user.click(await screen.findByRole("button", { name: "мышь" }));
  expect(guess).toHaveBeenCalledWith("1", "мышь");
  await screen.findByText("Почему");
  expect(screen.getByRole("status").textContent).toContain("муж");
  // The shelf keeps what was found.
  screen.getByRole("button", { name: "Правило ą" });
  await user.click(screen.getByRole("button", { name: "Следующий ключ" }));
  expect(screen.queryByText("Почему")).toBeNull();
  expect(screen.getByRole("button", { name: "мышь" }).hasAttribute("disabled")).toBe(false);
});

test("a link to another language offers to open it there", async () => {
  const learn = vi.spyOn(api, "learn").mockResolvedValue({ ...me, target_language: "de", level: "A2" });
  window.history.replaceState(null, "", "/de/case/dative");
  renderApp();
  await userEvent.click(await screen.findByRole("button", { name: "Открыть: Немецкий" }));
  expect(learn.mock.calls[0]?.[0]).toBe("de");
  await waitFor(() => expect(window.location.pathname).toBe("/de/case/dative"));
});

test("the next person does not find the drafts of the last one", async () => {
  sessionStorage.setItem("level-test.pl.A1", "{}");
  sessionStorage.setItem("something-else", "stays");
  forgetDrafts();
  expect(Object.keys(sessionStorage)).toEqual(["something-else"]);
  sessionStorage.clear();
});
