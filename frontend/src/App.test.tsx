import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { api, type HomeData } from "./api/client";

const topic = (code: string, name: string, total = 10) => ({
  code,
  name,
  title: `Вопрос ${name}`,
  example: { text: "Piję kaw[ę].", translation: "Я пью кофе." },
  total,
  answered: 0,
  due: 0,
});

const home: HomeData = {
  language: "pl",
  due: 0,
  next_topic: { code: "pl.case.genitive", name: "dopełniacz", is_started: false },
  sections: [
    {
      code: "pl.cases",
      title: "Падежи",
      about: "Окончания",
      topics: [
        topic("pl.case.genitive", "dopełniacz"),
        { ...topic("pl.case.accusative", "biernik"), answered: 4 },
        topic("pl.case.dative", "celownik", 0),
      ],
    },
  ],
};

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  window.scrollTo = vi.fn();
  vi.spyOn(api, "me").mockResolvedValue({
    product_name: "Wordlify",
    base_language: "ru",
    ui_language: "ru",
  });
  vi.spyOn(api, "home").mockResolvedValue(home);
  vi.spyOn(api, "due").mockResolvedValue([]);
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

test("a topic opens from the home screen, and the name of the app leads back", async () => {
  renderApp();
  await userEvent.click(await screen.findByRole("link", { name: /biernik.*4 из 10/ }));
  expect(await screen.findByText("Тема pl.case.accusative")).toBeTruthy();
  expect(window.location.pathname).toBe("/pl/case/accusative");
  expect(document.title).toBe("biernik · Wordlify");

  await userEvent.click(screen.getByRole("link", { name: "Wordlify" }));
  expect(await screen.findByRole("heading", { name: "Сегодня" })).toBeTruthy();
  // The progress is read again.
  expect(api.home).toHaveBeenCalledTimes(2);
});

test("a topic that is not written yet is visible, but cannot be opened", async () => {
  renderApp();
  expect(await screen.findByText("celownik")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /celownik/ })).toBeNull();
  cleanup();

  window.history.replaceState(null, "", "/pl/case/dative");
  renderApp();
  expect(await screen.findByText(/Такой страницы нет/)).toBeTruthy();
});

test("an address opens its screen, and the back button works", async () => {
  window.history.replaceState(null, "", "/pl/case/genitive");
  renderApp();
  expect(await screen.findByText("Тема pl.case.genitive")).toBeTruthy();
  await userEvent.click(screen.getByRole("link", { name: "Wordlify" }));
  await screen.findByRole("heading", { name: "Сегодня" });
  window.history.back();
  expect(await screen.findByText("Тема pl.case.genitive")).toBeTruthy();
});

test("today offers mistakes first, then the next topic", async () => {
  renderApp();
  const next = await screen.findByRole("link", { name: "Начать: dopełniacz" });
  expect(next.getAttribute("href")).toBe("/pl/case/genitive");
  cleanup();

  vi.spyOn(api, "home").mockResolvedValue({ ...home, due: 2 });
  renderApp();
  expect(await screen.findByText("2 ошибки пора повторить.")).toBeTruthy();
  await userEvent.click(screen.getByRole("link", { name: "Повторить ошибки" }));
  expect(await screen.findByText("Повторять пока нечего.")).toBeTruthy();
});
