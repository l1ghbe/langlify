import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { api } from "./api/client";

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(api, "me").mockResolvedValue({
    product_name: "Wordlify",
    base_language: "ru",
    ui_language: "ru",
  });
  vi.spyOn(api, "skills").mockResolvedValue([
    { code: "acc", name: "biernik", title: "Пью" },
    { code: "gen", name: "dopełniacz", title: "Нет" },
  ]);
  vi.spyOn(api, "skill").mockImplementation(async (code) => ({
    code,
    level: "A1",
    title: `Тема ${code}`,
    exercises: [
      {
        id: code,
        state: "due",
        before: "Piję kaw",
        after: ".",
        options: ["a", "ę"],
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

test("another topic can be chosen, and it is remembered", async () => {
  renderApp();
  expect(await screen.findByText("Тема acc")).toBeTruthy();

  await userEvent.click(screen.getByRole("combobox", { name: "Тема" }));
  await userEvent.click(screen.getByRole("option", { name: "dopełniacz" }));
  expect(await screen.findByText("Тема gen")).toBeTruthy();

  cleanup();
  renderApp();
  expect(await screen.findByText("Тема gen")).toBeTruthy();
});

test("a remembered topic that no longer exists is ignored", async () => {
  localStorage.setItem("topic", "removed");
  renderApp();
  expect(await screen.findByText("Тема acc")).toBeTruthy();
});
