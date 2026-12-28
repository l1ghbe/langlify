import { type ReactNode, type Ref, type RefObject, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { widestWord } from "./Title";
import { createMouth, type Mouth as Engine, PACE } from "../mouth";
import { isMotionOn } from "../motion";

/** Twelve teeth on one line. The middle ones are the largest. */
const TEETH = Array.from({ length: 12 }, (_, index) => {
  const far = Math.abs(index - 5.5);
  return { x: 300 + (index - 6) * 38 + 1.5, height: 40 - far * 2.6 };
});

type Props = {
  ref: Ref<Engine>;
  box: RefObject<HTMLElement | null>;
  labelledBy: string;
  label: string;
  onPress: () => void;
  /** Printed on the tongue. */
  children: ReactNode;
};

/** Lips, teeth and a tongue with the form on it. The upper lip lies over the tongue. */
export function Mouth({ ref, box, labelledBy, label, onPress, children }: Props) {
  const tongue = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);

  useLayoutEffect(() => {
    const mouth = createMouth({ box: box.current!, tongue: tongue.current! }, isMotionOn());
    engine.current = mouth;
    mouth.measure();
    mouth.begin();
    const observer = "ResizeObserver" in window ? new ResizeObserver(mouth.measure) : null;
    observer?.observe(tongue.current!);
    return () => {
      observer?.disconnect();
      mouth.stop();
    };
  }, [box]);
  useImperativeHandle(ref, () => engine.current!, []);

  return (
    <section className="mouth" ref={box} aria-labelledby={labelledBy}>
      <svg className="mouth-lines" viewBox="0 0 600 300" aria-hidden="true">
        <path className="lip" data-part="lower" />
        <path className="throat" data-part="hole" />
      </svg>
      <div className="tongue" ref={tongue}>
        <svg className="tongue-shape" preserveAspectRatio="none" aria-hidden="true">
          <path data-part="body" />
          <path className="tongue-line" data-part="line" />
        </svg>
        <div className="tongue-form">{children}</div>
      </div>
      <svg className="mouth-lines mouth-front" viewBox="0 0 600 300" aria-hidden="true">
        <clipPath id="mouth-gap">
          <path data-part="gap" />
        </clipPath>
        <g clipPath="url(#mouth-gap)">
          <g className="teeth" data-part="teeth">
            {TEETH.map(({ x, height }) => (
              <rect key={x} x={x} y={-60} width={35} height={60 + height} rx={11} />
            ))}
          </g>
        </g>
        <path className="lip" data-part="upper" />
      </svg>
      <button type="button" className="mouth-press" aria-label={label} onClick={onPress} />
    </section>
  );
}

export interface Line {
  text: string;
  lang: string;
  caption: string;
  /** The same line may be said twice in a row. */
  turn: number;
}

/** What the mouth has just said. Every letter flies out of it at the moment of its sound. */
export function Said({ line, mouth }: { line: Line; mouth: RefObject<HTMLElement | null> }) {
  const letters = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = mouth.current?.getBoundingClientRect();
    if (!box || !letters.current || !isMotionOn()) return;
    const from = { x: box.left + box.width / 2, y: box.top + box.width * 0.24 };
    const all = [...letters.current.querySelectorAll<HTMLElement>(".letter")];
    const places = all.map((letter) => letter.getBoundingClientRect());
    const moves = all.map((letter, index) => {
      const { left, top, width, height } = places[index]!;
      const [x, y] = [from.x - left - width / 2, from.y - top - height / 2];
      return letter.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(0.1)`, fontVariationSettings: '"wght" 900', opacity: 0 },
          { opacity: 1, offset: 0.12 },
          {
            transform: `translate(${x * 0.45}px, ${y * 0.45 - 46}px) scale(1.5) rotate(${index % 2 ? 9 : -9}deg)`,
            fontVariationSettings: '"wght" 200',
            offset: 0.5,
          },
          { transform: "none", fontVariationSettings: '"wght" 900', opacity: 1 },
        ],
        { duration: 640, delay: index * PACE, easing: "cubic-bezier(0.3, 0.1, 0.2, 1)", fill: "backwards" },
      );
    });
    return () => moves.forEach((move) => move.cancel());
  }, [line, mouth]);

  const words = line.text.split(/[ \u00a0]/);
  let place = 0;
  return (
    <p className="said" data-turn={line.turn}>
      <span className="visually-hidden" lang={line.lang}>
        {line.text}
      </span>
      <span className="said-text" aria-hidden="true" lang={line.lang} ref={letters} style={widestWord(line.text)}>
        {words.map((word) => (
          <span key={place} className="word">
            {[...word].map((letter) => (
              <span key={place++} className="letter">
                {letter}
              </span>
            ))}
          </span>
        ))}
      </span>
      <span className="said-caption" key={line.turn}>
        {line.caption}
      </span>
    </p>
  );
}
