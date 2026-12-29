/**
 * The first screen: letters of many alphabets drift in the air and gather into a word.
 * Every letter is a point on a soft spring. Nothing is drawn while all of them rest.
 */
import { isMotionOn } from "./motion";

const FONT = '"Sofia Sans Extra Condensed Variable", sans-serif';
const ALPHABETS = "aąbcćdeęghjklłmnńoóprsśtuwyzźżäöüßñáéíúàçêœабвгджзиклмнопрстуфяあいのは你好学한글";
const PINK = "#ffb0d0";
const MINT = "#cfe5dc";
/** The size of a letter in the air. In a word it depends on how close the places are. */
const LARGE = 20;

interface Dot {
  x: number;
  y: number;
  /** Speed in pixels a second. */
  vx: number;
  vy: number;
  /** The place in the word. Without a place the letter drifts. */
  to: { x: number; y: number } | null;
  glyph: number;
  /** While it goes to its place: where from, how long already, and how far it swings aside. */
  from: { x: number; y: number };
  way: number;
  swing: number;
  /** From 0, in the air, to 1, in the word. */
  shown: number;
  /** When it may start: the word is written from left to right. */
  wait: number;
  seed: number;
  /** There is no room for it while a word is shown, so it fades. */
  isSpare: boolean;
  air: number;
}

type Pen = CanvasRenderingContext2D;
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One line, or two when that makes the letters larger: a phone is narrow. */
export function linesFor(text: string, area: Area, widthOf: (line: string) => number) {
  const words = text.split(/[ \u3000]/);
  const layouts = [[text]];
  for (let index = 1; index < words.length; index++)
    layouts.push([words.slice(0, index).join(" "), words.slice(index).join(" ")]);
  const sized = layouts.map((lines) => {
    const wide = Math.max(...lines.map(widthOf));
    return { lines, size: Math.min(area.width / wide, area.height / (lines.length * 0.86 + 0.14)) };
  });
  return sized.reduce((best, next) => (next.size > best.size * 1.15 ? next : best));
}

/** Places inside the word, as many as there are letters for it. */
function placesOf(text: string, area: Area, count: number) {
  const width = Math.ceil(area.width);
  const height = Math.ceil(area.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen || !width || !height) return { places: [], step: 0 };
  pen.font = `900 100px ${FONT}`;
  const { lines, size } = linesFor(text, area, (line) => pen.measureText(line).width / 100);
  pen.font = `900 ${size}px ${FONT}`;
  pen.textBaseline = "middle";
  lines.forEach((line, index) => pen.fillText(line, 0, height / 2 + (index - (lines.length - 1) / 2) * size * 0.86));
  const { data } = pen.getImageData(0, 0, width, height);
  const isInk = (x: number, y: number) => data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3]! > 120;
  let ink = 0;
  for (let y = 0; y < height; y += 2) for (let x = 0; x < width; x += 2) if (isInk(x, y)) ink += 4;
  const step = Math.max(4.4, Math.sqrt(ink / count));
  const places: { x: number; y: number }[] = [];
  for (let y = step / 2, row = 0; y < height; y += step, row++)
    for (let x = step / 2 + (row % 2 ? step / 2 : 0); x < width; x += step)
      if (isInk(x, y)) places.push({ x: area.x + x, y: area.y + y });
  return { places: places.slice(0, count), step };
}

/** All glyphs are drawn once. A frame only copies them. */
function drawGlyphs(scale: number) {
  const signs = [...ALPHABETS];
  const cell = Math.ceil(LARGE * 1.5 * scale);
  const sheet = document.createElement("canvas");
  sheet.width = cell * signs.length;
  sheet.height = cell * 2;
  const pen = sheet.getContext("2d")!;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.font = `800 ${LARGE * scale}px ${FONT}`;
  [MINT, PINK].forEach((color, row) => {
    pen.fillStyle = color;
    signs.forEach((sign, index) => pen.fillText(sign, (index + 0.5) * cell, (row + 0.5) * cell));
  });
  return { sheet, cell, count: signs.length };
}

const smooth = (part: number) => part * part * part * (part * (part * 6 - 15) + 10);

/** Upright strips, each read from the top down: two words sorted like this have neighbours in the same order. */
export function inStrips<Point extends { x: number; y: number }>(points: Point[], strips: number) {
  const byX = [...points].sort((a, b) => a.x - b.x);
  const size = points.length / strips;
  return Array.from({ length: strips }, (_, index) =>
    byX.slice(Math.round(index * size), Math.round((index + 1) * size)).sort((a, b) => a.y - b.y),
  ).flat();
}

/** A slow wind without a beginning: it never carries all letters to one side. */
const wind = (x: number, y: number, time: number, seed: number) => ({
  x: 16 * Math.sin(y / 130 + time * 0.35 + seed) + 7,
  y: 13 * Math.cos(x / 150 - time * 0.3 + seed * 2),
});

export function createLetters(canvas: HTMLCanvasElement, stage: () => HTMLElement | null) {
  const pen: Pen | null = canvas.getContext("2d");
  let glyphs: ReturnType<typeof drawGlyphs> | null = null;
  let dots: Dot[] = [];
  let size = { width: 0, height: 0, scale: 1 };
  let text = "";
  let small = 11;
  /** Seconds on the way. */
  let pace = 1;
  let frame = 0;
  let last = 0;
  let awakeUntil = 0;
  let pointer: { x: number; y: number } | null = null;

  const draw = () => {
    if (!pen || !glyphs) return;
    const { sheet, cell } = glyphs;
    pen.setTransform(size.scale, 0, 0, size.scale, 0, 0);
    pen.clearRect(0, 0, size.width, size.height);
    for (const dot of dots) {
      const side = (LARGE * (0.7 + dot.seed * 0.5) * (1 - dot.shown) + small * dot.shown) * 1.5;
      pen.globalAlpha = (0.12 + dot.seed * 0.26) * dot.air * (1 - dot.shown) + dot.shown;
      const row = dot.shown > 0.35 ? 1 : 0;
      pen.drawImage(sheet, dot.glyph * cell, row * cell, cell, cell, dot.x - side / 2, dot.y - side / 2, side, side);
    }
  };

  const move = (step: number, time: number) => {
    for (const dot of dots) {
      dot.wait -= step;
      const isCalled = dot.to && dot.wait <= 0;
      if (isCalled) {
        // The letter follows a point that glides to the place. So the pointer can still push it.
        dot.way = Math.min(1, dot.way + step / pace);
        const part = smooth(dot.way);
        const aside = Math.sin(Math.PI * part) * dot.swing;
        const [dx, dy] = [dot.to!.x - dot.from.x, dot.to!.y - dot.from.y];
        dot.vx += ((dot.from.x + dx * part - dy * aside - dot.x) * 210 - dot.vx * 27) * step;
        dot.vy += ((dot.from.y + dy * part + dx * aside - dot.y) * 210 - dot.vy * 27) * step;
      } else if (dot.to && dot.shown > 0.5) {
        // It waits for its turn in the old word.
        dot.vx += ((dot.from.x - dot.x) * 210 - dot.vx * 27) * step;
        dot.vy += ((dot.from.y - dot.y) * 210 - dot.vy * 27) * step;
      } else {
        // It starts from where the wind has brought it.
        dot.from = { x: dot.x, y: dot.y };
        const air = wind(dot.x, dot.y, time, dot.seed * 6);
        dot.vx += (air.x - dot.vx) * 1.6 * step;
        dot.vy += (air.y - dot.vy) * 1.6 * step;
      }
      if (pointer) {
        const dx = dot.x - pointer.x;
        const dy = dot.y - pointer.y;
        const far = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, 1 - far / 95) * 5200 * step;
        dot.vx += (dx / far) * push;
        dot.vy += (dy / far) * push;
      }
      dot.x += dot.vx * step;
      dot.y += dot.vy * step;
      const goal = dot.to && (dot.shown > 0.5 || (isCalled && dot.way > 0.45)) ? 1 : 0;
      dot.shown += (goal - dot.shown) * Math.min(1, step * 6);
      dot.air += (Number(!dot.isSpare) - dot.air) * Math.min(1, step * 2.5);
      if (dot.to) continue;
      // Who has left on one side comes back on the other.
      if (dot.x > size.width + 20) dot.x = -20;
      if (dot.x < -20) dot.x = size.width + 20;
      if (dot.y > size.height + 20) dot.y = -20;
      if (dot.y < -20) dot.y = size.height + 20;
    }
  };

  const tick = (time: number) => {
    // A tab that has slept must not throw the letters away.
    const step = Math.min(0.034, (time - (last || time)) / 1000);
    last = time;
    move(step / 2, time / 1000);
    move(step / 2, time / 1000);
    draw();
    frame = time < awakeUntil || pointer ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  };
  const wake = (time: number) => {
    awakeUntil = Math.max(awakeUntil, performance.now() + time);
    frame ||= requestAnimationFrame(tick);
  };

  const gather = (how: "write" | "flow" | "nudge") => {
    const box = canvas.getBoundingClientRect();
    const inner = stage()?.getBoundingClientRect();
    if (!inner) return;
    const area = { x: inner.left - box.left, y: inner.top - box.top, width: inner.width, height: inner.height };
    // Some letters always stay in the air.
    const { places, step } = placesOf(text, area, Math.floor(dots.length * 0.94));
    if (step) small = Math.min(13, Math.max(7, step * 1.7));
    // Neighbours stay neighbours, so one word flows into the next.
    const order = [...dots].sort((a, b) => Number(Boolean(b.to)) - Number(Boolean(a.to)));
    const chosen = order.slice(0, places.length);
    const isWritten = how === "write";
    // A longer word needs more letters. They come out of the ones that are already there.
    const old = chosen.filter((dot) => dot.to);
    if (old.length)
      for (const dot of chosen)
        if (!dot.to) {
          const { x, y } = old[Math.floor(Math.random() * old.length)]!;
          Object.assign(dot, { x, y, vx: 0, vy: 0, shown: 1, air: 0 });
        }
    const inAir = (size.width * size.height) / 5200;
    order.forEach((dot, index) => {
      if (index >= places.length) dot.to = null;
      dot.isSpare = index >= places.length + inAir;
    });
    pace = how === "nudge" ? 0.55 : 1.15;
    const strips = Math.max(1, Math.round(Math.sqrt(places.length)));
    const goals = inStrips(places, strips);
    inStrips(chosen, strips).forEach((dot, index) => {
      const place = goals[index]!;
      const late = (place.x - area.x) / Math.max(1, area.width);
      dot.to = place;
      dot.from = { x: dot.x, y: dot.y };
      dot.way = 0;
      dot.swing = how === "flow" ? 0.16 + dot.seed * 0.12 : 0;
      dot.wait = isWritten ? 0.2 + late * 0.5 + Math.random() * 0.16 : how === "flow" ? late * 0.3 + dot.seed * 0.12 : 0;
    });
    if (isMotionOn()) return wake(4500);
    for (const dot of dots) dot.air = Number(!dot.isSpare);
    for (const dot of dots) if (dot.to) Object.assign(dot, dot.to, { vx: 0, vy: 0, shown: 1, wait: 0 });
    draw();
  };

  return {
    /** The first word is written out of the air. The next ones flow out of each other. */
    show(next: string, isOtherLanguage: boolean) {
      const isFirst = !text;
      text = next;
      const go = () => text === next && dots.length > 0 && gather(isFirst ? "write" : isOtherLanguage ? "flow" : "nudge");
      if (!document.fonts?.load) return go();
      void document.fonts.load(`900 100px ${FONT}`, next + ALPHABETS).then(() => {
        if (!glyphs && pen) glyphs = drawGlyphs(size.scale);
        go();
      });
    },
    measure() {
      const { width, height } = canvas.getBoundingClientRect();
      if (!pen || !width || (width === size.width && height === size.height)) return;
      size = { width, height, scale: Math.min(2, window.devicePixelRatio || 1) };
      canvas.width = Math.round(width * size.scale);
      canvas.height = Math.round(height * size.scale);
      const count = Math.round(Math.min(3000, Math.max(1700, (width * height) / 210)));
      const isFirst = dots.length === 0;
      dots.length = Math.min(dots.length, count);
      while (dots.length < count)
        dots.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: 0,
          vy: 0,
          to: null,
          from: { x: 0, y: 0 },
          way: 0,
          swing: 0,
          glyph: Math.floor(Math.random() * [...ALPHABETS].length),
          shown: 0,
          wait: 0,
          seed: Math.random(),
          isSpare: false,
          air: 1,
        });
      if (!isFirst && text) gather("nudge");
    },
    point(place: { x: number; y: number } | null) {
      if (!isMotionOn()) return;
      pointer = place;
      wake(1800);
    },
    stop() {
      cancelAnimationFrame(frame);
      text = "";
    },
  };
}
