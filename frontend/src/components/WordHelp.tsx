import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, type WordMeaning } from "../api/client";
import { useI18n } from "../i18n";
import { type Place, placesOf, rangeOf, rememberWordHelp } from "../words";

interface Open extends WordMeaning {
  word: string;
  phrase: Element;
  place: Place;
}

const PRESSED = "word-pressed";
const POINTED = "word-pointed";

/** Paints letters without changing the page. An old browser shows only the meaning. */
function paint(name: string, range: Range | null) {
  if (typeof Highlight === "undefined" || !CSS.highlights) return;
  if (range) CSS.highlights.set(name, new Highlight(range));
  else CSS.highlights.delete(name);
}

const phraseAt = (target: EventTarget | null) => {
  if (!(target instanceof Element) || target.closest("a, button, input")) return null;
  return target.closest("[data-words]");
};

/**
 * What a word means, next to the word. One listener serves every phrase of the app, so a phrase
 * stays plain text and a screen reader does not meet a hundred buttons.
 */
export function WordHelp({ language }: { language: string }) {
  const { t, language: explained } = useI18n();
  const words = useQuery({
    queryKey: ["words", language, explained],
    queryFn: () => api.words(language),
    staleTime: Infinity,
  }).data;
  const [open, setOpen] = useState<Open | null>(null);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!words) return;
    const known = (phrase: Element) => {
      const text = phrase.textContent ?? "";
      return placesOf(text).flatMap((place) => {
        const word = text.slice(place.start, place.end);
        const meaning = words[word.toLowerCase()];
        return meaning ? [{ ...meaning, word, phrase, place }] : [];
      });
    };
    const wordAt = (event: MouseEvent) => {
      const phrase = phraseAt(event.target);
      return phrase
        ? known(phrase).find(({ place }) =>
            [...rangeOf(phrase, place).getClientRects()].some(
              (box) =>
                event.clientX >= box.left - 2 &&
                event.clientX <= box.right + 2 &&
                event.clientY >= box.top &&
                event.clientY <= box.bottom,
            ),
          )
        : undefined;
    };
    const close = () => setOpen(null);
    const press = (event: MouseEvent) => {
      if (event.target instanceof Node && card.current?.contains(event.target)) return;
      const found = wordAt(event);
      // Somebody who marks a text to copy it does not ask for a word.
      if (found && !getSelection()?.isCollapsed) return;
      setOpen((now) =>
        found && !(now?.phrase === found.phrase && now.place.start === found.place.start) ? found : null,
      );
    };
    let painted = false;
    const point = (event: PointerEvent) => {
      const found = event.pointerType === "mouse" ? wordAt(event) : undefined;
      if (!found && !painted) return;
      painted = Boolean(found);
      paint(POINTED, found ? rangeOf(found.phrase, found.place) : null);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") return close();
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      const phrase = document.activeElement;
      if (!step || !phrase?.matches("[data-words]")) return;
      const all = known(phrase);
      if (!all.length) return;
      event.preventDefault();
      setOpen((now) => {
        const index =
          now?.phrase === phrase ? all.findIndex(({ place }) => place.start === now.place.start) : -1;
        const next = index < 0 ? (step > 0 ? 0 : all.length - 1) : index + step;
        return all[Math.max(0, Math.min(all.length - 1, next))] ?? null;
      });
    };
    document.addEventListener("click", press);
    document.addEventListener("pointermove", point);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", close, { passive: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("click", press);
      document.removeEventListener("pointermove", point);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
      paint(POINTED, null);
    };
  }, [words]);

  useLayoutEffect(() => {
    if (!open || !card.current) return;
    rememberWordHelp();
    const range = rangeOf(open.phrase, open.place);
    paint(PRESSED, range);
    const { style, offsetWidth, offsetHeight } = card.current;
    const word = range.getBoundingClientRect?.();
    if (word) {
      const left = Math.max(12, Math.min(word.left, document.documentElement.clientWidth - offsetWidth - 12));
      const above = word.top - offsetHeight - 8;
      style.left = `${left}px`;
      style.top = `${above > 8 ? above : word.bottom + 8}px`;
    }
    // The next exercise or page takes the phrase away, and its word with it.
    const gone = new MutationObserver(() => {
      if (!open.phrase.isConnected || open.phrase.textContent?.slice(open.place.start, open.place.end) !== open.word)
        setOpen(null);
    });
    gone.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      gone.disconnect();
      paint(PRESSED, null);
    };
  }, [open]);

  return (
    <div role="status" aria-label={t("wordMeaning")}>
      {open && (
        <div className="word-card" ref={card} key={`${open.word}${open.place.start}`}>
          <strong lang={language}>{open.word}</strong>
          <span>{open.meaning}</span>
          {open.base && (
            <span className="word-base">
              {t("wordBase")} <span lang={language}>{open.base}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
