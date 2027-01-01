import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { api } from "../api/client";
import { GlossaryContext, placesOf, rangeOf } from "../words";
import { Example } from "./Example";
import { WordHelp } from "./WordHelp";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const show = async () => {
  const words = {
    ich: { meaning: "I", base: null },
    wohne: { meaning: "live", base: "wohnen" },
  };
  const answer = vi.spyOn(api, "words").mockResolvedValue(words);
  const client = new QueryClient();
  // Nothing on the screen says that the words are here, so they are loaded before it opens.
  await client.prefetchQuery({ queryKey: ["words", "de", "ru"], queryFn: () => api.words("de") });
  render(
    <QueryClientProvider client={client}>
      <GlossaryContext value={true}>
        <WordHelp language="de" />
        <Example example={{ text: "Ich wohn[e] in Berlin.", translation: "I live in Berlin." }} />
      </GlossaryContext>
    </QueryClientProvider>,
  );
  expect(answer).toHaveBeenCalledOnce();
};
const phrase = () => document.querySelector<HTMLElement>("[data-words]")!;

test("a word cut by a mark is still one word", async () => {
  await show();
  const places = placesOf(phrase().textContent!);
  expect(places.map((place) => rangeOf(phrase(), place).toString())).toEqual(["Ich", "wohne", "in", "Berlin"]);
});

test("the arrow keys walk over the words, and Escape closes the meaning", async () => {
  await show();
  phrase().focus();
  fireEvent.keyDown(phrase(), { key: "ArrowRight" });
  expect(screen.getByRole("status").textContent).toContain("IchI");
  fireEvent.keyDown(phrase(), { key: "ArrowRight" });
  expect(screen.getByRole("status").textContent).toContain("wohnen");
  fireEvent.keyDown(phrase(), { key: "Escape" });
  expect(screen.getByRole("status").textContent).toBe("");
});
