import { type CSSProperties, useSyncExternalStore } from "react";

/** An average heavy letter with the space after it, in font sizes. For a browser that cannot measure. */
const AVERAGE = 0.46;
/** --tracking in styles.css. */
const TRACKING = 0.02;
const SIZE = 100;

let brush: CanvasRenderingContext2D | null = null;

/**
 * How wide a line of the display font is, in font sizes. "m" is three times as wide as "i", so the
 * number of letters is not enough to know if a word fits.
 */
export function widthOf(line: string): number {
  if (typeof document.fonts === "undefined") return line.length * AVERAGE;
  if (!brush) {
    brush = document.createElement("canvas").getContext("2d");
    if (!brush) return line.length * AVERAGE;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--display");
    brush.font = `900 ${SIZE}px ${family || "sans-serif"}`;
  }
  return brush.measureText(line).width / SIZE + line.length * TRACKING;
}

function onFonts(onChange: () => void) {
  document.fonts?.addEventListener("loadingdone", onChange);
  return () => document.fonts?.removeEventListener("loadingdone", onChange);
}

/** A number that is measured with widthOf. It is measured again when the font has come. */
export const useMeasured = (measure: () => number) => useSyncExternalStore(onFonts, measure);

/** The longest word of a sentence: CSS makes the letters small enough for it. */
export function useWidestWord(text: string): CSSProperties {
  const width = useMeasured(() => Math.max(...text.split(" ").map(widthOf)));
  return { "--width": width } as CSSProperties;
}
