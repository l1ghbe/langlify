import { type CSSProperties, type HTMLAttributes, type PointerEvent, useLayoutEffect, useRef } from "react";
import { isMotionOn, swell } from "../motion";

/** The length of the longest word: CSS makes the title small enough for it. */
export function widestWord(text: string): CSSProperties {
  const letters = Math.max(...text.split(" ").map((word) => word.length));
  return { "--letters": letters } as CSSProperties;
}

type Props = Omit<HTMLAttributes<HTMLHeadingElement>, "children"> & { text: string };

/**
 * A large title made of letters that can change their weight. They grow when the screen opens, and
 * become thin near the pointer. A screen reader gets the whole text and not the letters.
 */
export function Title({ text, ...heading }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const frame = useRef(0);

  useLayoutEffect(() => {
    if (title.current && isMotionOn()) return swell(title.current);
  }, [text]);
  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);

  const follow = ({ clientX, clientY }: PointerEvent) => {
    const element = title.current;
    if (!element || !isMotionOn()) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const letters = [...element.querySelectorAll<HTMLElement>(".letter")];
      const places = letters.map((letter) => letter.getBoundingClientRect());
      letters.forEach((letter, index) => {
        const { x, y, width, height } = places[index]!;
        const distance = Math.hypot(clientX - x - width / 2, (clientY - y - height / 2) / 2);
        const near = Math.max(0, 1 - distance / (height * 1.1));
        letter.style.fontVariationSettings = `"wght" ${Math.round(900 - 780 * near)}`;
      });
    });
  };
  const leave = () => {
    cancelAnimationFrame(frame.current);
    for (const letter of title.current?.querySelectorAll<HTMLElement>(".letter") ?? [])
      letter.style.fontVariationSettings = "";
  };

  const words = text.split(" ");
  return (
    <h1
      style={widestWord(text)}
      {...heading}
      ref={title}
      aria-label={text}
      onPointerMove={follow}
      onPointerLeave={leave}
      onPointerCancel={leave}
    >
      {words.map((word, place) => (
        // oxlint-disable-next-line react/no-array-index-key -- the words have no other name
        <span key={place} aria-hidden="true">
          <span className="word">
            {[...word].map((letter, index) => (
              // oxlint-disable-next-line react/no-array-index-key -- the same letter comes twice
              <span key={index} className="letter" data-letter={letter}>
                {letter}
              </span>
            ))}
          </span>
          {place < words.length - 1 && " "}
        </span>
      ))}
    </h1>
  );
}
