import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { api, type HomeData, type StoryStep } from "../api/client";
import { TargetLanguageContext } from "../targetLanguage";
import { StoryScreen } from "./Stories";

const card = {
  code: "pl.story.cafe",
  level: "A1",
  title: "В кафе",
  about: "",
  step: 0,
  total: 3,
  is_completed: false,
};
const home: HomeData = {
  language: "pl",
  letters: "",
  has_glossary: false,
  keys: { found: 0, total: 0 },
  hook: null,
  plan: [],
  due: 0, due_now: 0, checkpoint: null,
  next_topic: null,
  levels: [],
  exams: [],
  sections: [],
  stories: [card],
};
const step = (changes: Partial<StoryStep>): StoryStep => ({
  kind: "answer",
  speaker: null,
  text: null,
  translation: "",
  prompt: "",
  before: "",
  after: ".",
  options: [],
  ...changes,
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("a story goes on line by line, and an answer becomes a part of it", async () => {
  vi.spyOn(api, "story").mockResolvedValue({
    ...card,
    steps: [
      step({ kind: "line", speaker: "Kelnerka", text: "Co podać?" }),
      step({ before: "Poproszę kaw", options: ["a", "ę"] }),
      step({ before: "Bardzo ", prompt: "Поблагодари" }),
    ],
  });
  const save = vi.spyOn(api, "saveStory").mockResolvedValue();
  const answer = vi
    .spyOn(api, "answerStory")
    .mockResolvedValueOnce({ verdict: "wrong", text: "Poproszę kawę.", why: "Biernik." })
    .mockResolvedValueOnce({ verdict: "missing_marks", text: "Bardzo dziękuję.", why: "-uję." });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TargetLanguageContext value="pl">
        <StoryScreen card={card} home={home} />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Co podać?")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
  fireEvent.click(await screen.findByRole("button", { name: "a" }));
  expect(await screen.findByText("Biernik.", { exact: false })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
  // The phrase stays as it should be, not as it was answered.
  expect(await screen.findByText("Poproszę kawę.")).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Твой ответ"), { target: { value: "dziekuje" } });
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  expect(await screen.findByText("Почти!", { exact: false })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Дальше" }));
  expect(await screen.findByText("Конец")).toBeTruthy();
  expect(answer.mock.calls).toEqual([
    ["pl.story.cafe", 1, "a"],
    ["pl.story.cafe", 2, "dziekuje"],
  ]);
  await vi.waitFor(() => expect(save.mock.calls.map((call) => call[1])).toEqual([1, 2, 3]));
});
