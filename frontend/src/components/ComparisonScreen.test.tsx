import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { api, type Topic } from "../api/client";
import { TargetLanguageContext } from "../targetLanguage";
import { ComparisonScreen } from "./ComparisonScreen";

const topic = (code: string, name: string): Topic => ({
  code,
  name,
  title: "",
  example: { text: "", translation: "" },
  total: 10,
  answered: 0,
  due: 0,
  parts: [],
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("another case changes the ending, and another word keeps the case", async () => {
  const form = (text: string) => ({ text, translation: text, note: null });
  vi.spyOn(api, "comparison").mockResolvedValue({
    title: "Одно слово",
    about: "",
    topics: [
      { code: "pl.case.nominative", cue: "что?" },
      { code: "pl.case.genitive", cue: "нет чего?" },
    ],
    words: [
      { word: "woda", translation: "вода", forms: [form("To jest wod[a]."), form("Nie ma wod[y].")] },
      { word: "dom", translation: "дом", forms: [form("To jest dom[]."), form("Nie ma dom[u].")] },
    ],
  });
  const section = {
    code: "pl.cases",
    title: "Падежи",
    about: "",
    has_comparison: true,
    topics: [topic("pl.case.nominative", "mianownik"), topic("pl.case.genitive", "dopełniacz")],
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TargetLanguageContext value="pl">
        <ComparisonScreen section={section} />
      </TargetLanguageContext>
    </QueryClientProvider>,
  );
  const sentence = () => document.querySelector(".compare-sentence")?.textContent;
  fireEvent.click(await screen.findByRole("button", { name: /dopełniacz/ }));
  expect(sentence()).toBe("Nie ma wody.");
  fireEvent.click(screen.getByRole("button", { name: "dom" }));
  expect(sentence()).toBe("Nie ma domu.");
  expect(screen.getByRole("link", { name: /dopełniacz/ }).getAttribute("href")).toBe(
    "/pl/case/genitive",
  );
  fireEvent.click(screen.getByRole("button", { name: /mianownik/ }));
  expect(sentence()).toBe("To jest dom.");
  expect(document.querySelector(".compare-ending")?.textContent).toBe("–");
});
