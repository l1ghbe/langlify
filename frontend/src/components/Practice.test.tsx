import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, type Exercise, type Rule } from "../api/client";
import { createTranslator, I18nContext, type Language } from "../i18n";
import { buildQueue, Practice } from "./Practice";

const rule: Rule = {
  name: "biernik",
  title: "Винительный падеж",
  idea: { text: "Идея", example: { pl: "Piję kaw[ę].", translation: "Я пью кофе." } },
  when: [],
  signals: [],
  singular: [{ who: "Предметы", base: "dom", form: "dom[]", note: "Не меняется" }],
  plural: [],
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
  state,
  before: "Poproszę kaw",
  after: ".",
  options: ["a", "ę"],
  translation: "Кофе, пожалуйста.",
});

test("mistakes come before new phrases", () => {
  const all = [exercise("1", "new"), exercise("2", "waiting"), exercise("3", "due"), exercise("4", "done")];
  expect(buildQueue(all)).toEqual(["3", "1"]);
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
      <Practice skillCode="x" />
    </QueryClientProvider>,
  );

const press = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));

test("explains a mistake, repeats it, and finishes after the right answer", async () => {
  vi.spyOn(api, "skill")
    .mockResolvedValueOnce(skill(exercise("1", "new")))
    .mockResolvedValue(skill(exercise("1", "waiting")));
  mockAnswers();
  renderPractice();
  await press("К фразам");

  await press("a");
  expect(await screen.findByText("Ты её просишь.")).toBeTruthy();
  expect(screen.getByText("Повторим ещё раз в конце занятия")).toBeTruthy();
  expect(screen.getByText("Вернётся через 1 день")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("kawę");

  // The only phrase was wrong, so practice goes on with the same phrase, not answered yet.
  await press("Дальше");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("kaw?");
  await press("ę");
  expect(await screen.findByText("Верно")).toBeTruthy();
  expect(screen.queryByText("Повторим ещё раз в конце занятия")).toBeNull();

  await press("Закончить");
  expect(await screen.findByText("1 фраза вернётся позже, чтобы запомниться.")).toBeTruthy();
});

test("a mistake waits for the other phrases, and repeats until it is right", async () => {
  vi.spyOn(api, "skill").mockResolvedValue(skill(exercise("1", "new"), exercise("2", "new")));
  const answer = mockAnswers();
  renderPractice();
  await press("К фразам");

  for (const [ending, button] of [
    ["a", "Дальше"],
    ["ę", "Дальше"],
    ["a", "Дальше"],
    ["ę", "Закончить"],
  ] as const) {
    await press(ending);
    await press(button);
  }

  expect(await screen.findByText("На сегодня всё")).toBeTruthy();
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
  await press("К фразам");
  await press("a");
  await screen.findByText("Не то окончание");

  rerender(inLanguage("en"));
  expect(await screen.findByText("A coffee, please.")).toBeTruthy();
  expect(screen.getByText("Not this ending")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("kawę");
});

test("the first visit starts with the rule, the next ones with a phrase", async () => {
  vi.spyOn(api, "skill").mockResolvedValue(skill(exercise("1", "new")));
  renderPractice();
  expect((await screen.findByRole("heading", { level: 1 })).textContent).toContain("biernik");
  expect(screen.getByRole("row", { name: /Предметы/ }).textContent).toContain("dom dom");
  expect(screen.queryByRole("button", { name: "ę" })).toBeNull();
  cleanup();

  vi.spyOn(api, "skill").mockResolvedValue(skill(exercise("1", "done"), exercise("2", "new")));
  renderPractice();
  expect(await screen.findByRole("button", { name: "ę" })).toBeTruthy();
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
