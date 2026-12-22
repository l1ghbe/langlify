import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { api, type Exercise } from "../api/client";
import { buildQueue, Practice } from "./Practice";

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

test("explains a mistake and shows the right ending", async () => {
  const skill = (state: Exercise["state"]) => ({
    code: "x",
    level: "A1",
    title: "Тема",
    exercises: [exercise("1", state)],
  });
  vi.spyOn(api, "skill").mockResolvedValueOnce(skill("new")).mockResolvedValue(skill("waiting"));
  vi.spyOn(api, "answer").mockResolvedValue({
    verdict: "wrong",
    accepted: "ę",
    solution: "Poproszę kawę.",
    reason: "Ты её просишь.",
    returns_in_days: 1,
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Practice skillCode="x" />
    </QueryClientProvider>,
  );

  await userEvent.click(await screen.findByRole("button", { name: "a" }));
  expect(await screen.findByText("Ты её просишь.")).toBeTruthy();
  expect(screen.getByText("Вернётся через 1 день")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("kawę");

  await userEvent.click(screen.getByRole("button", { name: "Закончить" }));
  expect(await screen.findByText("1 фраза вернётся позже, чтобы запомниться.")).toBeTruthy();
});
