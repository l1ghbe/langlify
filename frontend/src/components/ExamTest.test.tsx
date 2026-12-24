import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { api, type ExamTest as Test, type TestPart } from "../api/client";
import { TargetLanguageContext } from "../targetLanguage";
import { ExamTest } from "./ExamTest";

const exam = {
  code: "pl.exam.b1",
  level: "B1",
  title: "Экзамен B1",
  start: "Готовлюсь",
  practice: ["reading", "writing"],
  tests: ["first"],
};
const tasks = [
  {
    id: "notice",
    title: "Объявление",
    lines: [{ speaker: null, text: "Winda nie działa." }],
    questions: [
      { id: "a", text: "Co nie działa?", prompt: null, options: ["Winda.", "Lampa."] },
      { id: "b", text: "Szukam ___. (siostra)", prompt: null, options: [] },
    ],
  },
];
const part = (changes: Partial<TestPart> = {}): TestPart => ({
  code: "reading",
  title: "Чтение",
  minutes: 20,
  questions: 2,
  state: "waiting",
  seconds_left: null,
  tasks: [],
  answers: {},
  right: null,
  results: [],
  ...changes,
});
const running = (seconds: number) => part({ state: "running", seconds_left: seconds, tasks });
const mockExam = (parts: TestPart[], changes: Partial<Test> = {}): Test => ({
  title: "Экзамен B1",
  pass_percent: 50,
  is_full: false,
  is_started: true,
  is_finished: false,
  parts,
  earlier: [],
  ...changes,
});
const finished = mockExam(
  [
    part({
      state: "done",
      tasks,
      answers: { "notice/a": "Lampa.", "notice/b": "siostry" },
      right: 1,
      results: [
        { id: "notice/a", is_right: false, answer: "Winda.", why: "Лифт." },
        { id: "notice/b", is_right: true, answer: "siostry", why: "Szukać." },
      ],
    }),
  ],
  { is_finished: true },
);

function show(first: Test) {
  vi.stubGlobal("scrollTo", vi.fn());
  vi.spyOn(api, "examTest").mockResolvedValue(first);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TargetLanguageContext value="pl">
        <ExamTest exam={exam} test="first" />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("answers of one part are sent together, and the result follows", async () => {
  vi.spyOn(api, "startTestPart").mockResolvedValue(mockExam([running(90)]));
  const save = vi.spyOn(api, "saveTestAnswers").mockResolvedValue(finished);
  show(mockExam([part()], { is_started: false }));
  fireEvent.click(await screen.findByRole("button", { name: "Начать: чтение" }));
  expect((await screen.findByRole("timer")).textContent).toBe("1:30");
  fireEvent.click(screen.getByLabelText("Lampa."));
  fireEvent.change(screen.getByLabelText("Твой ответ"), { target: { value: "siostry" } });
  expect(screen.getByText("Отвечено 2 из 2")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Закончить часть" }));

  expect(await screen.findByRole("heading", { name: "Результат" })).toBeTruthy();
  expect(save.mock.calls).toEqual([
    [
      "pl.exam.b1",
      "first",
      "reading",
      { answers: { "notice/a": "Lampa.", "notice/b": "siostry" }, is_finished: true },
    ],
  ]);
  expect(screen.getByText("Порог 50% набран")).toBeTruthy();
  expect(screen.getByText("Лифт.", { exact: false })).toBeTruthy();
  // Only the parts that a program cannot check.
  expect(screen.getByRole("link", { name: "К письму" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "К разговору" })).toBeNull();
});

test("the part is closed when its time is over", async () => {
  const save = vi.spyOn(api, "saveTestAnswers").mockResolvedValue(finished);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  show(mockExam([running(2)]));
  fireEvent.click(await screen.findByLabelText("Winda."));
  await act(() => vi.advanceTimersByTimeAsync(2500));
  await waitFor(() => expect(screen.getByRole("heading", { name: "Результат" })).toBeTruthy());
  expect(save.mock.lastCall?.[3]).toEqual({ answers: { "notice/a": "Winda." }, is_finished: true });
});

test("an answer is not lost when the screen is closed at once", async () => {
  const save = vi.spyOn(api, "saveTestAnswers").mockResolvedValue(mockExam([running(60)]));
  const { unmount } = show(mockExam([running(60)]));
  fireEvent.click(await screen.findByLabelText("Winda."));
  unmount();
  expect(save.mock.calls[0]?.[3]).toEqual({ answers: { "notice/a": "Winda." }, is_finished: false });
});
