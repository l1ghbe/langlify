import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { api } from "../api/client";
import { TargetLanguageContext } from "../targetLanguage";
import { TensesScreen } from "./TensesScreen";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const tense = (place: "past" | "now", name: string, title: string, topic: string | null) => ({
  topic,
  place,
  name,
  title,
  when: `когда: ${title}`,
  signals: "wczoraj",
});
const forms = (first: string[], second: string[], text: string) => ({
  forms: [first, second],
  text,
  translation: "",
});

test("a person changes every tense, and a tense opens its details", async () => {
  vi.spyOn(api, "tenses").mockResolvedValue({
    title: "Все времена",
    about: "",
    persons: [
      { word: "ja", meaning: "я" },
      { word: "ty", meaning: "ты" },
    ],
    tenses: [
      tense("past", "przeszły", "Делал", "pl.verb.past"),
      tense("now", "teraźniejszy", "Делаю", null),
    ],
    verbs: [
      {
        verb: "czytać",
        meaning: "читать",
        note: "",
        tenses: [
          forms(["czyta[łem]", "czyta[łam]"], ["czyta[łeś]", "czyta[łaś]"], "Długo czyta[łem]."),
          forms(["czyta[m]"], ["czyta[sz]"], "Teraz czyta[m]."),
        ],
      },
    ],
  });
  const section = {
    code: "pl.verbs",
    title: "Глаголы",
    about: "",
    has_comparison: false,
    has_sheet: false,
    has_tenses: true,
    topics: [
      {
        code: "pl.verb.past",
        name: "czas przeszły",
        title: "",
        example: { text: "", translation: "" },
        total: 14,
        answered: 0,
        due: 0,
        parts: [],
      },
    ],
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TargetLanguageContext value="pl">
        <TensesScreen section={section} topics={section.topics} />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );
  // It opens on "now", and this tense has no topic to practise.
  const past = await screen.findByRole("button", { name: /Делал/ });
  expect(screen.getByText("когда: Делаю")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /Потренировать/ })).toBeNull();
  // Both forms are shown: for a man and for a woman.
  expect(past.textContent).toContain("czytałemczytałam");

  const persons = screen.getByRole("group", { name: "Лицо" });
  fireEvent.click(within(persons).getByRole("button", { name: "ty" }));
  expect(past.textContent).toContain("czytałeśczytałaś");

  fireEvent.click(past);
  expect(screen.getByText("когда: Делал")).toBeTruthy();
  expect(screen.getByRole("link", { name: /Потренировать/ }).getAttribute("href")).toBe(
    "/pl/verb/past",
  );
});
