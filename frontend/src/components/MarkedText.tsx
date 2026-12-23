import { useEffect, useRef } from "react";
import { spin } from "../motion";
import { useTargetLanguage } from "../targetLanguage";

/** The brackets split a text into: plain, marked, plain, marked, plain. */
const partsOf = (text: string) => text.split(/\[([^\]]*)\]/);

export const marksOf = (text: string) => partsOf(text).filter((part, index) => index % 2 && part);

/** A mark that turns through other endings when it is first seen and under the pointer. */
function ReelMark({ text, reel }: { text: string; reel: string[] }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = mark.current;
    if (!element) return;
    const again = () => spin(element, reel);
    const link = element.closest("a");
    link?.addEventListener("pointerenter", again);
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      // Marks that are seen together stop one after another, from left to right.
      spin(element, reel, 150 + entry.boundingClientRect.left / 6 + entry.boundingClientRect.top / 8);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      link?.removeEventListener("pointerenter", again);
    };
  }, [reel, text]);
  return (
    <span ref={mark} className="mark">
      {text}
    </span>
  );
}

/** Words and the spaces between them. The brackets belong to their word: "kaw[ę].", " ", "Proszę". */
const wordsOf = (text: string) => text.match(/(?:[^\s[]|\[[^\]]*\])+|\s+/g) ?? [];

/** A text with the part that changes on a solid block: "Piję kaw[ę]." An empty mark means that nothing is added. */
export function MarkedText({ text, reel, lang }: { text: string; reel?: string[]; lang?: string }) {
  const learned = useTargetLanguage();
  const language = lang ?? learned;
  return (
    <span lang={language}>
      {wordsOf(text).map((word, place) => {
        if (!word.includes("[")) return word;
        const parts = partsOf(word).map((part, index) =>
          index % 2 && part ? (
            reel ? (
              <ReelMark key={index} text={part} reel={reel} />
            ) : (
              <span key={index} className="mark">
                {part}
              </span>
            )
          ) : (
            part
          ),
        );
        // An ending and a full stop never go to the next line without their word.
        return (
          // oxlint-disable-next-line react/no-array-index-key -- the same word comes twice
          <span key={place} className="marked-word">
            {parts}
          </span>
        );
      })}
    </span>
  );
}
