import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../api/client";
import { TargetLanguageContext } from "../targetLanguage";
import { ExamPractice } from "./ExamPractice";

const exam = {
  code: "pl.exam.b1",
  level: "B1",
  title: "Экзамен B1",
  start: "Готовлюсь",
  practice: ["reading", "listening"],
  has_test: false,
};
const task = {
  id: "notice",
  title: "Объявление",
  lines: [{ speaker: null, text: "Winda nie działa." }],
  questions: [{ id: "a", text: "Co nie działa?", prompt: null, options: ["Winda.", "Lampa."] }],
};

const show = (part: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TargetLanguageContext value="pl">
        <ExamPractice exam={exam} part={part} taskId="notice" />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.spyOn(api, "examPractice").mockResolvedValue({
    code: "reading",
    name: "czytanie",
    title: "Чтение",
    how: ["Сначала вопросы"],
    tasks: [task],
    prompts: [],
  });
  vi.spyOn(api, "checkExamTask").mockResolvedValue([
    { id: "a", is_right: false, answer: "Winda.", why: "Лифт не работает." },
  ]);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("answers are checked together and explained", async () => {
  show("reading");
  expect(await screen.findByText("Winda nie działa.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Ответь на все вопросы" })).toHaveProperty(
    "disabled",
    true,
  );
  fireEvent.click(screen.getByLabelText("Lampa."));
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  expect(await screen.findByText("Верно 0 из 1")).toBeTruthy();
  expect(screen.getByText("Лифт не работает.", { exact: false })).toBeTruthy();
  expect(api.checkExamTask).toHaveBeenCalledWith("pl.exam.b1", "reading", "notice", {
    a: "Lampa.",
  });
});

/** jsdom plays nothing, so the test says what happens to a recording. */
const stubAudio = (opens: boolean) => {
  const played: string[] = [];
  vi.stubGlobal(
    "Audio",
    class {
      playbackRate = 1;
      onended: (() => void) | null = null;
      constructor(public src: string) {
        played.push(src);
      }
      play() {
        return opens ? Promise.resolve() : Promise.reject(new Error("no recording"));
      }
      pause() {}
    },
  );
  return played;
};

test("a recording hides its text until the answers are checked", async () => {
  const played = stubAudio(true);
  show("listening");
  fireEvent.click(await screen.findByRole("button", { name: "Слушать" }));
  expect(played).toEqual(["/api/speech/pl?text=Winda%20nie%20dzia%C5%82a."]);
  expect(await screen.findByRole("button", { name: "Остановить" })).toBeTruthy();
  expect(screen.queryByText("Winda nie działa.")).toBeNull();
  fireEvent.click(screen.getByLabelText("Winda."));
  fireEvent.click(screen.getByRole("button", { name: "Проверить" }));
  expect(await screen.findByText("Winda nie działa.")).toBeTruthy();
});

test("a voice of the device reads what has no recording", async () => {
  stubAudio(false);
  const speak = vi.fn();
  vi.stubGlobal("SpeechSynthesisUtterance", class {
    constructor(public text: string) {}
  });
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [
      { lang: "pl-PL", localService: false, name: "network" },
      { lang: "pl-PL", localService: true, name: "device" },
    ],
    cancel: vi.fn(),
    speak,
  });
  show("listening");
  fireEvent.click(await screen.findByRole("button", { name: "Слушать" }));
  await waitFor(() =>
    expect(speak.mock.calls[0]?.[0]).toMatchObject({
      text: "Winda nie działa.",
      voice: { name: "device" },
    }),
  );
});

test("if nothing can read it, the text can be read", async () => {
  stubAudio(false);
  show("listening");
  fireEvent.click(await screen.findByRole("button", { name: "Слушать" }));
  expect(await screen.findByText("Winda nie działa.")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Слушать" })).toBeNull();
});

test("a draft is counted and saved when the field is left", async () => {
  const draft = { text: "Cześć!", checked: [] };
  vi.mocked(api.examPractice).mockResolvedValue({
    code: "writing",
    name: "pisanie",
    title: "Письмо",
    how: ["Сначала пункты"],
    tasks: [],
    prompts: [
      {
        id: "notice",
        title: "Приглашение",
        minutes: 20,
        words: 60,
        task: "Napisz e-mail.",
        points: ["kiedy"],
        phrases: [],
        checklist: ["Есть подпись"],
        sample: ["Cześć, Marku!"],
        draft,
      },
    ],
  });
  const save = vi.spyOn(api, "saveDraft").mockImplementation(async (_, __, ___, value) => value);
  show("writing");
  const field = await screen.findByLabelText("Твой текст");
  expect(field).toHaveProperty("value", "Cześć!");
  fireEvent.change(field, { target: { value: "Cześć, Marku! Zapraszam." } });
  expect(screen.getByText("Слов: 3 из 60")).toBeTruthy();
  fireEvent.blur(field);
  expect(await screen.findByText("Сохранено")).toBeTruthy();
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.calls[0]?.[3]).toEqual({ text: "Cześć, Marku! Zapraszam.", checked: [] });
});
