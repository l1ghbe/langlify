import { type RefObject, useLayoutEffect, useRef } from "react";
import { createLetters } from "../letters";

type Props = {
  text: string;
  /** A new value blows the word away before the next one gathers. */
  lang: string;
  /** The part of the screen for the word. The letters fly over all of it. */
  stage: RefObject<HTMLElement | null>;
};

/** Letters in the air that become a word. The word itself is written next to it for screen readers. */
export function LetterCloud({ text, lang, stage }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const letters = useRef<ReturnType<typeof createLetters> | null>(null);
  const shown = useRef("");

  useLayoutEffect(() => {
    const cloud = createLetters(canvas.current!, () => stage.current);
    letters.current = cloud;
    shown.current = "";
    cloud.measure();
    const observer = "ResizeObserver" in window ? new ResizeObserver(cloud.measure) : null;
    observer?.observe(canvas.current!);
    const scene = canvas.current!.parentElement!;
    const follow = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const box = canvas.current!.getBoundingClientRect();
      cloud.point({ x: event.clientX - box.left, y: event.clientY - box.top });
    };
    const leave = () => cloud.point(null);
    scene.addEventListener("pointermove", follow);
    scene.addEventListener("pointerleave", leave);
    return () => {
      observer?.disconnect();
      scene.removeEventListener("pointermove", follow);
      scene.removeEventListener("pointerleave", leave);
      cloud.stop();
    };
  }, [stage]);

  useLayoutEffect(() => {
    letters.current?.show(text, shown.current !== lang);
    shown.current = lang;
  }, [text, lang]);

  return <canvas ref={canvas} className="letters" aria-hidden="true" />;
}
