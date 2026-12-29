import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, type Exercise, type Rule } from "../api/client";
import { createTranslator, I18nContext, type Language } from "../i18n";
import { TargetLanguageContext } from "../targetLanguage";
import { buildQueue, isFromMemory, learnedFrom, Practice } from "./Practice";
import { RulePage } from "./RulePage";

const rule: Rule = {
  kind: "rule",
  name: "biernik",
  title: "Винительный падеж",
  phrases: [],
  idea: { text: "Идея", example: { text: "Piję kaw[ę].", translation: "Я пью кофе." } },
  when: [],
  signals: [],
  singular: [{ who: "Предметы", base: "dom", form: "dom[]", note: "Не меняется" }],
  plural: [],
  verbs: [],
  tables: [],
  traps: [],
};

beforeEach(() => {
  vi.spyOn(api, "rule").mockResolvedValue(rule);
  // jsdom draws nothing, so it may not know how to show a dialog.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const exercise = (id: string, state: Exercise["state"]): Exercise => ({
  id,
  skill: "x",
  topic: "biernik",
  kind: "ending",
  page: "rule",
  is_translation_hidden: false,
  state,
  before: "Poproszę kaw",
  after: ".",
  options: ["a", "ę"],
  say: null,
  tiles: [],
  wrong: null,
  hint: null,
  translation: "Кофе, пожалуйста.",
});

test("mistakes come before new phrases", () => {
  const all = [exercise("1", "new"), exercise("2", "waiting"), exercise("3", "due"), exercise("4", "done"), exercise("5", "again")];
  // A mistake of today waits at the end, also after a reload.
  expect(buildQueue([...all].reverse())).toEqual(["3", "1", "5"]);
});

test("the finish marks the learned part of a phrase", () => {
  expect(learnedFrom(exercise("1", "new"), "Poproszę kawę.")?.text).toBe("Poproszę kaw[ę].");
  // A whole sentence has no such part, and a sound is not a phrase.
  expect(learnedFrom({ ...exercise("1", "new"), kind: "order" }, "Piję kawę.")).toBeNull();
  expect(learnedFrom({ ...exercise("1", "new"), before: "Mam " }, "Poproszę kawę.")).toBeNull();
});

const skill = (...exercises: Exercise[]) => ({ code: "x", level: "A1", title: "Тема", exercises });

/** The server: "ę" is right, and a mistake comes back tomorrow. */
function mockAnswers() {
  return vi.spyOn(api, "answer").mockImplementation(async (_id, ending) => ({
    verdict: ending === "ę" ? "correct" : "wrong",
    accepted: "ę",
    solution: "Poproszę kawę.",
    reason: "Ты её просишь.",
    returns_in_days: 1,
  }));
}

const renderPractice = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TargetLanguageContext value="pl">
        <Practice skillCode="x" />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );

const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));

test("explains a mistake, repeats it, and finishes after the right answer", async () => {
  vi.spyOn(api, "skill")
    .mockResolvedValueOnce(skill(exercise("1", "new")))
    .mockResolvedValue(skill(exercise("1", "waiting")));
  mockAnswers();
  renderPractice();

  await press("a");
  expect(await screen.findByText("Ты её просишь.")).toBeTruthy();
  // A wrong button does not look like a chosen one, and the right one is marked.
  expect(screen.getByRole("button", { name: "a" }).dataset.result).toBe("wrong");
  expect(screen.getByRole("button", { name: "ę" }).dataset.result).toBe("right");
  expect(screen.getByText("Повторим в конце занятия и завтра")).toBeTruthy();
  expect(screen.queryByText("Вернётся через 1 день")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("kawę");

  // The only phrase was wrong, so practice goes on with the same phrase, not answered yet.
  await press("Дальше");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("kaw?");
  await press("ę");
  expect(await screen.findByText("Верно")).toBeTruthy();
  expect(screen.queryByText("Повторим в конце занятия и завтра")).toBeNull();

  await press("Закончить");
  // The finish shows the phrase that was learned, and only true numbers.
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("Poproszę kawę.");
  expect(screen.getByText("Пройдено: Тема")).toBeTruthy();
  expect(
    screen.getByText("1 фраза, верно с первого раза: 0. Завтра вернётся 1 фраза."),
  ).toBeTruthy();
});

test("the phrase has a place for the longest ending, so its size stays after the answer", async () => {
  const size = () => Number(document.querySelector<HTMLElement>(".phrase")!.style.getPropertyValue("--width"));
  vi.spyOn(api, "skill").mockResolvedValue(skill({ ...exercise("1", "new"), before: "Mam kawiarni", options: ["ę", "ą"] }));
  mockAnswers();
  renderPractice();
  await screen.findByRole("button", { name: "ę" });
  const short = size();
  cleanup();

  vi.spyOn(api, "skill").mockResolvedValue(skill({ ...exercise("1", "new"), before: "Mam kawiarni", options: ["ę", "ami"] }));
  renderPractice();
  const button = await screen.findByRole("button", { name: "ę" });
  const long = size();
  expect(long).toBeGreaterThan(short);
  await userEvent.click(button);
  expect(await screen.findByText("Верно")).toBeTruthy();
  expect(size()).toBe(long);
});

test("a mistake waits for the other phrases, and repeats until it is right", async () => {
  vi.spyOn(api, "skill").mockResolvedValue(skill(exercise("1", "new"), exercise("2", "new")));
  const answer = mockAnswers();
  renderPractice();

  for (const [ending, button] of [
    ["a", "Дальше"],
    ["ę", "Дальше"],
    ["a", "Дальше"],
    ["ę", "Закончить"],
  ] as const) {
    await press(ending);
    await press(button);
  }

  // Two mistakes with the same phrase are still one phrase.
  expect(
    await screen.findByText("2 фразы, верно с первого раза: 1. Завтра вернётся 1 фраза."),
  ).toBeTruthy();
  expect(answer.mock.calls.map(([id]) => id)).toEqual(["1", "2", "1", "1"]);
});

test("changing the language keeps the answered phrase on the screen", async () => {
  vi.spyOn(api, "skill")
    .mockResolvedValueOnce(skill(exercise("1", "new"), exercise("2", "new")))
    .mockResolvedValue({
      ...skill({ ...exercise("1", "waiting"), translation: "A coffee, please." }, exercise("2", "new")),
      title: "Topic",
    });
  mockAnswers();
  const client = new QueryClient();
  const inLanguage = (language: Language) => (
    <I18nContext value={createTranslator(language)}>
      <QueryClientProvider client={client}>
        <Practice skillCode="x" />
      </QueryClientProvider>
    </I18nContext>
  );
  const { rerender } = render(inLanguage("ru"));
  await press("a");
  await screen.findByText("Не то окончание");

  rerender(inLanguage("en"));
  expect(await screen.findByText("A coffee, please.")).toBeTruthy();
  expect(screen.getByText("Not this ending")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("kawę");
});

test("a finished topic is repeated from the start", async () => {
  vi.spyOn(api, "skill").mockResolvedValue(skill(exercise("1", "done"), exercise("2", "waiting")));
  renderPractice();
  expect(await screen.findByText("Осталось 2 фразы")).toBeTruthy();
  expect(screen.getByRole("button", { name: "ę" })).toBeTruthy();
});

test("the rule opens only after an answer and does not lose the phrase", async () => {
  vi.spyOn(api, "skill").mockResolvedValue(skill(exercise("1", "done"), exercise("2", "new")));
  mockAnswers();
  renderPractice();
  const ruleButton = await screen.findByRole<HTMLButtonElement>("button", { name: "Правило" });
  expect(ruleButton.disabled).toBe(true);

  await press("a");
  await screen.findByText("Не то окончание");
  await press("Правило");
  expect(await screen.findByText("Винительный падеж")).toBeTruthy();

  await press("Закрыть");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Не то окончание")).toBeTruthy();
});

test("mistakes of all topics are repeated without an intro, each with its own rule", async () => {
  vi.spyOn(api, "due")
    .mockResolvedValueOnce([exercise("1", "due"), { ...exercise("2", "due"), skill: "y", topic: "dopełniacz" }])
    .mockResolvedValue([]);
  mockAnswers();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Practice skillCode={null} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("biernik")).toBeTruthy();
  await press("ę");
  await press("Дальше");
  expect(screen.getByText("dopełniacz")).toBeTruthy();
  await press("ę");
  await press("Правило");
  expect(api.rule).toHaveBeenCalledWith("y");
  await press("Закрыть");
  await press("Закончить");
  expect(await screen.findByText("Повторение закончено")).toBeTruthy();
});

test("a phrase stays on the screen when it leaves the list of mistakes", async () => {
  vi.spyOn(api, "due").mockResolvedValueOnce([exercise("1", "due")]).mockResolvedValue([]);
  mockAnswers();
  const client = new QueryClient();
  const inLanguage = (language: Language) => (
    <I18nContext value={createTranslator(language)}>
      <QueryClientProvider client={client}>
        <Practice skillCode={null} />
      </QueryClientProvider>
    </I18nContext>
  );
  const { rerender } = render(inLanguage("ru"));
  await press("ę");
  await screen.findByText("Верно");
  rerender(inLanguage("en"));
  await vi.waitFor(() => expect(api.due).toHaveBeenCalledTimes(2));
  expect(await screen.findByText("Correct")).toBeTruthy();
});

test("coming back to a topic does not repeat what has been answered", async () => {
  vi.spyOn(api, "skill")
    .mockResolvedValueOnce(skill(exercise("1", "done"), exercise("2", "new"), exercise("3", "new")))
    .mockResolvedValue(skill(exercise("1", "done"), exercise("2", "done"), exercise("3", "new")));
  const client = new QueryClient();
  const screenWithPractice = (
    <QueryClientProvider client={client}>
      <Practice skillCode="x" />
    </QueryClientProvider>
  );
  render(screenWithPractice);
  expect(await screen.findByText("Осталось 2 фразы")).toBeTruthy();
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 10));
  render(screenWithPractice);
  expect(await screen.findByText("Осталась 1 фраза")).toBeTruthy();
});

test("a word topic starts with its words and asks for a word", async () => {
  vi.spyOn(api, "rule").mockResolvedValue({
    kind: "words",
    name: "napoje",
    title: "Напитки",
    about: "Двенадцать слов",
    phrases: [],
    words: [
      {
        word: "kawa",
        gender: "f",
        forms: null,
        swatch: null,
        meaning: "кофе",
        note: null,
        example: { text: "Piję [kawę].", translation: "Я пью кофе." },
      },
    ],
  });
  vi.spyOn(api, "skill").mockResolvedValue(
    skill({ ...exercise("1", "new"), kind: "word", page: "words", before: "Poproszę ", options: ["kawę", "wodę"] }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RulePage skillCode="x" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("женский род")).toBeTruthy();
  cleanup();

  renderPractice();
  expect(await screen.findByRole("button", { name: "wodę" })).toBeTruthy();
  expect(screen.getByText("Выбери слово")).toBeTruthy();
  expect(screen.getByRole("button", { name: "wodę" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Слова", hidden: true })).toBeTruthy();
});

test("a word that comes back is typed, and the options are one press away", async () => {
  const word = { kind: "word" as const, before: "Poproszę ", options: ["kawę", "wodę"] };
  vi.spyOn(api, "skill").mockResolvedValue(
    skill({ ...exercise("1", "due"), ...word }, { ...exercise("2", "new"), ...word }),
  );
  const answer = vi.spyOn(api, "answer").mockResolvedValue({
    verdict: "missing_marks",
    accepted: "kawę",
    solution: "Poproszę kawę.",
    reason: "Кофе.",
    returns_in_days: 1,
  });
  renderPractice();
  await userEvent.type(await screen.findByLabelText("Вспомни и напиши слово"), "kawe{Enter}");
  expect(await screen.findByText("Почти! Не хватает особых букв")).toBeTruthy();
  expect(answer).toHaveBeenCalledWith("1", "kawe");
  await press("Дальше");

  // The second one is new, so it is chosen.
  expect(screen.queryByLabelText("Вспомни и напиши слово")).toBeNull();
  await press("wodę");
  await press("Дальше");

  // Both were wrong. This time each has to be remembered.
  await press("Показать варианты");
  expect(screen.getByRole("button", { name: "kawę" })).toBeTruthy();
});

test("a sentence is put together, corrected and translated", async () => {
  vi.spyOn(api, "skill").mockResolvedValue(
    skill(
      { ...exercise("1", "due"), kind: "order", tiles: ["kawa", "piję", "kawę"] },
      { ...exercise("2", "due"), kind: "correct", wrong: "Piję kawa." },
      { ...exercise("3", "due"), kind: "translate", hint: "pić, kawa" },
    ),
  );
  const answer = vi.spyOn(api, "answer").mockImplementation(async (_id, text) => ({
    verdict: /piję kawę/i.test(text) ? "correct" : "wrong",
    accepted: "Piję kawę.",
    solution: "Piję kawę.",
    reason: "Пью что?",
    returns_in_days: null,
  }));
  renderPractice();
  await screen.findByText(/Собери фразу/);
  await press("kawa");
  await press("piję");
  // It cannot be taken twice, and the keyboard goes on from it.
  expect(screen.getByRole("button", { name: "kawa" }).getAttribute("aria-disabled")).toBe("true");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "piję" }));
  await press("Убрать: kawa");
  await press("kawę");
  await press("Проверить");
  expect(await screen.findByText("Piję kawę.")).toBeTruthy();
  expect(answer).toHaveBeenLastCalledWith("1", "piję kawę");
  await press("Дальше");

  await press("kawa.");
  await userEvent.type(screen.getByLabelText(/^Верная форма вместо/), "kawą{Enter}");
  expect(await screen.findByText("Правильно вот так")).toBeTruthy();
  expect(screen.getByText("Piję kawą")).toBeTruthy();
  await press("Дальше");

  expect(screen.getByText("pić, kawa")).toBeTruthy();
  await userEvent.type(screen.getByLabelText("Перевод"), "Piję kawę{Enter}");
  expect(answer).toHaveBeenLastCalledWith("3", "Piję kawę");
  await press("Дальше");
  // The mistake is back.
  expect(screen.getByText(/не подходит/)).toBeTruthy();
});

test("the last words of a topic are written from memory", () => {
  const words = Array.from({ length: 10 }, (_, index) => ({
    ...exercise(String(index), "new"),
    kind: "word" as const,
    page: "words" as const,
  }));
  expect(words.map((item) => isFromMemory(item, words, false)).lastIndexOf(false)).toBe(6);
  const [first] = words;
  if (!first) throw new Error("no words");
  expect(isFromMemory(first, words, true)).toBe(true);
  expect(isFromMemory({ ...first, kind: "reply" }, words, true)).toBe(false);
});

test("a reply is chosen, and the translation opens on request", async () => {
  const reply = {
    ...exercise("1", "new"),
    kind: "reply" as const,
    before: "",
    after: "",
    say: "Kartą czy gotówką?",
    options: ["Kartą.", "Paragon."],
    translation: "Картой или наличными?",
    is_translation_hidden: true,
  };
  vi.spyOn(api, "skill").mockResolvedValue(skill(reply));
  const answer = vi.spyOn(api, "answer").mockResolvedValue({
    verdict: "correct",
    solution: "Kartą.",
    accepted: "Kartą.",
    reason: "Нужно выбрать",
    returns_in_days: null,
  });
  renderPractice();
  expect(await screen.findByText("Kartą czy gotówką?")).toBeTruthy();
  expect(screen.queryByText("Картой или наличными?")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Показать перевод" }));
  expect(screen.getByText("Картой или наличными?")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Kartą." }));
  expect(answer).toHaveBeenCalledWith("1", "Kartą.");
  expect(await screen.findByText("Нужно выбрать")).toBeTruthy();
});

test("a sentence is heard and put together", async () => {
  const played: string[] = [];
  vi.stubGlobal(
    "Audio",
    class {
      constructor(src: string) {
        played.push(src);
      }
      play() {
        return Promise.resolve();
      }
      pause() {}
    },
  );
  const heard = { ...exercise("7", "new"), kind: "listen" as const, tiles: ["jest", "to", "kawa"], is_translation_hidden: true };
  vi.spyOn(api, "skill").mockResolvedValue(skill(heard));
  renderPractice();
  await userEvent.click(await screen.findByRole("button", { name: "Слушать" }));
  expect(played).toEqual(["/api/exercises/7/speech"]);
  expect(screen.queryByText(heard.translation)).toBeNull();
  expect(screen.getByRole("button", { name: "kawa" })).toBeTruthy();
  vi.unstubAllGlobals();
});

test("1, 2 and 3 choose an option, but not while the rule is open", async () => {
  vi.spyOn(api, "skill").mockResolvedValue(skill(exercise("1", "new"), exercise("2", "new")));
  const answer = mockAnswers();
  renderPractice();
  await screen.findByRole("button", { name: "ę" });
  await userEvent.keyboard("7");
  expect(answer).not.toHaveBeenCalled();
  await userEvent.keyboard("2");
  expect(await screen.findByText("Верно")).toBeTruthy();
  // The answer is given, so the keys are free, and Enter goes on.
  await userEvent.keyboard("1{Enter}");
  await userEvent.keyboard("1");
  expect(await screen.findByText("Не то окончание")).toBeTruthy();
  await press("Правило");
  await userEvent.keyboard("2");
  expect(answer.mock.calls).toEqual([
    ["1", "ę"],
    ["2", "a"],
  ]);
});

test("one minute takes what is due, then new phrases, and offers five more", async () => {
  const due = ["1", "2"].map((id) => exercise(id, "due"));
  const fresh = ["4", "5", "6", "7"].map((id) => exercise(id, "new"));
  vi.spyOn(api, "due").mockResolvedValueOnce(due).mockResolvedValue([]);
  vi.spyOn(api, "home").mockResolvedValue({ next_topic: { code: "x" } } as Awaited<
    ReturnType<typeof api.home>
  >);
  vi.spyOn(api, "skill")
    .mockResolvedValueOnce(skill(exercise("3", "waiting"), ...fresh))
    .mockResolvedValue(skill(exercise("7", "new")));
  const answer = mockAnswers();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TargetLanguageContext value="pl">
        <Practice skillCode={null} isShort story={{ href: "/s", title: "Лифт" }} />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );
  for (const button of ["Дальше", "Дальше", "Дальше", "Дальше", "Закончить"]) {
    await press("ę");
    await press(button);
  }
  expect(answer.mock.calls.map(([id]) => id)).toEqual(["1", "2", "4", "5", "6"]);
  expect(await screen.findByText(/На сегодня этого хватит/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Прочитать историю: Лифт" })).toBeTruthy();
  await press("Ещё пять");
  expect(await screen.findByText("Осталась 1 фраза")).toBeTruthy();
});

test("with nothing to repeat, the next topic is one press away", async () => {
  vi.spyOn(api, "due").mockResolvedValue([]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Practice
        skillCode={null}
        following={{ href: "/de/words/about", title: "О себе", name: "über mich" }}
      />
    </QueryClientProvider>,
  );
  const next = await screen.findByRole("link", { name: "Дальше: О себе über mich" });
  expect(next.getAttribute("href")).toBe("/de/words/about");
});

test("optional phrases come ten at a time", async () => {
  const user = userEvent.setup();
  const phrases = Array.from({ length: 12 }, (_, i) => exercise(`p${i}`, "new"));
  const known = new Set<string>();
  vi.spyOn(api, "moreOf").mockImplementation(async () => ({
    code: "x",
    level: "A1",
    title: "Тема",
    exercises: phrases.map((item) => ({ ...item, state: known.has(item.id) ? "waiting" : "new" })),
  }));
  vi.spyOn(api, "answer").mockImplementation(async (id) => {
    known.add(id);
    return { verdict: "correct", accepted: "ę", solution: "Poproszę kawę.", reason: "", returns_in_days: 7 };
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nContext value={createTranslator("ru")}>
        <TargetLanguageContext value="pl">
          <Practice skillCode="x" isMore />
        </TargetLanguageContext>
      </I18nContext>
    </QueryClientProvider>,
  );
  for (let i = 0; i < 10; i++) {
    await user.click(await screen.findByRole("button", { name: /ę$/ }));
    await user.click(await screen.findByRole("button", { name: /Дальше|Закончить|Готово/ }));
  }
  await user.click(await screen.findByRole("button", { name: "Ещё десять" }));
  await screen.findByRole("button", { name: /ę$/ });
  expect(known.size).toBe(10);
});
