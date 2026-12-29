import { createContext, useContext } from "react";

/** Words of the language being learned can be pressed. False while it has no glossary. */
export const GlossaryContext = createContext(false);

const HELPED = { "data-words": true, tabIndex: 0 } as const;

/** Props for an element with a phrase. A press on a word there opens its meaning: see WordHelp. */
export const useWordHelp = (): typeof HELPED | Record<string, never> =>
  useContext(GlossaryContext) ? HELPED : {};

const KEY = "pressed-a-word";

export function knowsWordHelp() {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    // Storage can be closed by the browser. Then the tip stays.
    return false;
  }
}

export function rememberWordHelp() {
  try {
    localStorage.setItem(KEY, "yes");
  } catch {
    // Not important enough to tell the user.
  }
}

export interface Place {
  start: number;
  end: number;
}

/** Where the words of a text stand. "E-Mail" is two words, as in the glossary. */
export const placesOf = (text: string): Place[] =>
  [...text.matchAll(/\p{L}+/gu)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));

/** The part of the page with these letters, even when a mark cuts the word: "wohn" + "e". */
export function rangeOf(element: Element, { start, end }: Place): Range {
  const range = document.createRange();
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let passed = 0;
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (passed <= start && start < passed + length) range.setStart(node, start - passed);
    if (end <= passed + length) {
      range.setEnd(node, end - passed);
      break;
    }
    passed += length;
  }
  return range;
}
