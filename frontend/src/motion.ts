import { useSyncExternalStore } from "react";

/**
 * The switch for all motion. It belongs to the device and not to the user, because it is about the
 * battery: the same person may want motion on a laptop and none on an old phone.
 * "auto" follows the system.
 */
export const MOTION_SETTINGS = ["auto", "on", "off"] as const;
export type MotionSetting = (typeof MOTION_SETTINGS)[number];

const KEY = "motion";
const isSetting = (value: string | null): value is MotionSetting =>
  (MOTION_SETTINGS as readonly (string | null)[]).includes(value);

export function motionSetting(): MotionSetting {
  try {
    const saved = localStorage.getItem(KEY);
    return isSetting(saved) ? saved : "auto";
  } catch {
    // Storage can be closed by the browser. The app works without it.
    return "auto";
  }
}

const systemReduces = () => window.matchMedia?.("(prefers-reduced-motion: reduce)");

/** styles.css looks only at this attribute, so there is one place that decides. */
function apply(setting: MotionSetting) {
  const isOn = setting === "auto" ? !systemReduces()?.matches : setting === "on";
  document.documentElement.dataset.motion = isOn ? "on" : "off";
}

export const isMotionOn = () => document.documentElement.dataset.motion === "on";

/** For a component that shows something else without motion. */
export function useMotion() {
  return useSyncExternalStore((onChange) => {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributeFilter: ["data-motion"] });
    return () => observer.disconnect();
  }, isMotionOn);
}

export function setMotion(setting: MotionSetting) {
  try {
    localStorage.setItem(KEY, setting);
  } catch {
    // It still works until the page is closed.
  }
  apply(setting);
}

/** Called once, before the first screen. The address "/?motion=off" changes the setting. */
export function startMotion() {
  const url = new URL(window.location.href);
  const asked = url.searchParams.get(KEY);
  if (isSetting(asked)) {
    setMotion(asked);
    url.searchParams.delete(KEY);
    window.history.replaceState(window.history.state, "", url);
  } else {
    apply(motionSetting());
  }
  systemReduces()?.addEventListener("change", () => apply(motionSetting()));
}

/** The same spring as --spring in styles.css. */
const spring = () => getComputedStyle(document.documentElement).getPropertyValue("--spring");
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
const weight = (value: number) => `"wght" ${value}`;
const lettersOf = (element: Element) => [...element.querySelectorAll<HTMLElement>(".letter")];

/** The letters of a title grow from thin to heavy, one after another. */
export function swell(title: Element) {
  // A title under the curtain waits until it can be seen.
  const start = document.querySelector(".curtain") ? 200 : 0;
  const letters = lettersOf(title);
  const pace = Math.min(34, 420 / letters.length);
  const moves = letters.flatMap((letter, index) => {
    const timing = { duration: 800, delay: start + index * pace, fill: "backwards" as const };
    return [
      letter.animate(
        [
          { transform: "translateY(0.32em) scaleY(0.3)", opacity: 0 },
          { opacity: 1, offset: 0.25 },
          { transform: "none", opacity: 1 },
        ],
        { ...timing, easing: spring() },
      ),
      // No spring here: above the final weight a letter would be wider and push the others.
      letter.animate([{ fontVariationSettings: weight(60) }, { fontVariationSettings: weight(900) }], {
        ...timing,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      }),
    ];
  });
  // A letter that has arrived is free to follow the pointer.
  for (const move of moves) move.finished.catch(() => {});
  return () => {
    for (const move of moves) move.cancel();
  };
}

/** The ending turns through other endings, like a reel, and stops on its own. */
export function spin(mark: HTMLElement, others: string[], delay = 0) {
  if (!isMotionOn() || mark.querySelector(".reel")) return;
  const own = mark.textContent;
  const fitting = others.filter((other) => other !== own && other.length <= own.length);
  if (fitting.length < 2) return;
  const start = Math.floor(Math.random() * fitting.length);
  const row = Array.from({ length: 6 }, (_, index) => fitting[(start + index) % fitting.length]);
  const reel = document.createElement("span");
  reel.className = "reel";
  reel.setAttribute("aria-hidden", "true");
  const strip = document.createElement("span");
  for (const text of [...row, own]) {
    const item = document.createElement("span");
    item.textContent = text ?? "";
    strip.append(item);
  }
  reel.append(strip);
  mark.append(reel);
  strip
    .animate([{ transform: "none" }, { transform: `translateY(-${row.length * 100}%)` }], {
      duration: 900,
      delay,
      easing: "cubic-bezier(0.15, 0.85, 0.2, 1)",
      fill: "both",
    })
    .finished.catch(() => {})
    .then(() => reel.remove());
}

/** Where an element will be when it has landed. While it flies, its rectangle is somewhere else. */
export function placeAtRest(element: Element) {
  const { x, y, width, height } = element.getBoundingClientRect();
  const { a, e, f } = new DOMMatrix(getComputedStyle(element).transform);
  const scale = a || 1;
  const [ownWidth, ownHeight] = [width / scale, height / scale];
  // It grows from its centre, so the centre only has to give back the shift.
  return {
    x: x + width / 2 - e - ownWidth / 2,
    y: y + height / 2 - f - ownHeight / 2,
    width: ownWidth,
    height: ownHeight,
  };
}

/** The small squares of a closed stage grow into the marks of its steps. */
export function flyMarks(from: Element[], to: Element[]) {
  if (!isMotionOn()) return;
  to.forEach((mark, index) => {
    const start = from[index]?.getBoundingClientRect();
    if (!start) return;
    const end = mark.getBoundingClientRect();
    const x = start.x + start.width / 2 - end.x - end.width / 2;
    const y = start.y + start.height / 2 - end.y - end.height / 2;
    mark.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${start.width / end.width})` },
        { transform: "none" },
      ],
      { duration: 560, delay: index * 35, easing: spring() || "ease-out", fill: "backwards" },
    );
  });
}

/** Small blocks fly out of a right answer and fall. */
export function burst(from: Element | null, delay = 0) {
  if (!from || !isMotionOn()) return;
  const { x, y, width, height } = placeAtRest(from);
  const layer = document.createElement("div");
  layer.className = "burst";
  layer.setAttribute("aria-hidden", "true");
  // It lies on the page and not on the screen, so it stays with the answer when the page scrolls.
  layer.style.height = `${document.documentElement.scrollHeight}px`;
  const moves = Array.from({ length: 16 }, (_, index) => {
    const block = document.createElement("i");
    const size = 8 + Math.random() * 16;
    block.style.cssText = `left:${x + window.scrollX + Math.random() * width}px;top:${y + window.scrollY + height / 2}px;width:${size}px;height:${size}px`;
    layer.append(block);
    const side = (index / 15 - 0.5) * 2;
    const far = side * (90 + Math.random() * 130);
    const high = -(70 + Math.random() * 130);
    const turn = side * 270;
    return block.animate(
      [
        { transform: "scale(0)", easing: "cubic-bezier(0.1, 0.8, 0.4, 1)" },
        {
          transform: `translate(${far * 0.7}px, ${high}px) rotate(${turn * 0.6}deg) scale(1)`,
          offset: 0.4,
          easing: "cubic-bezier(0.6, 0, 0.9, 0.6)",
        },
        { transform: `translate(${far}px, ${high + 340}px) rotate(${turn}deg) scale(0.2)` },
      ],
      { duration: 900 + Math.random() * 300, delay, fill: "both" },
    ).finished;
  });
  document.body.append(layer);
  void Promise.allSettled(moves).then(() => layer.remove());
}

const COLUMNS = 6;

/**
 * The pressed row grows into a curtain with the name of the next screen. The screen changes behind
 * it, and the curtain leaves in columns. Clicks go through it: nobody has to wait for the end.
 */
export async function openWithCurtain(row: Element, name: string, lang: string | undefined, go: () => void) {
  if (!isMotionOn() || document.querySelector(".curtain")) {
    go();
    return;
  }
  const path = window.location.pathname;
  const { top, right, bottom, left } = row.getBoundingClientRect();
  const curtain = document.createElement("div");
  curtain.className = "curtain";
  curtain.setAttribute("aria-hidden", "true");
  const columns = Array.from({ length: COLUMNS }, () => document.createElement("i"));
  const title = document.createElement("p");
  title.style.setProperty("--letters", String(Math.max(...name.split(" ").map((word) => word.length), 5)));
  if (lang) title.lang = lang;
  for (const word of name.split(" ")) {
    const part = document.createElement("span");
    part.className = "word";
    for (const letter of word) {
      const item = document.createElement("span");
      item.className = "letter";
      item.textContent = letter;
      item.dataset.letter = letter;
      part.append(item);
    }
    title.append(part, " ");
  }
  curtain.append(...columns, title);
  document.body.append(curtain);
  try {
    const { innerWidth: width, innerHeight: height } = window;
    lettersOf(title).forEach((letter, index) =>
      letter.animate(
        [
          { fontVariationSettings: weight(60), transform: "translateY(0.4em)", opacity: 0 },
          { fontVariationSettings: weight(900), transform: "none", opacity: 1 },
        ],
        { duration: 380, delay: 60 + index * 14, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" },
      ),
    );
    await curtain.animate(
      [
        {
          clipPath: `inset(${Math.max(0, top)}px ${Math.max(0, width - right)}px ${Math.max(0, height - bottom)}px ${Math.max(0, left)}px)`,
        },
        { clipPath: "inset(0px)" },
      ],
      { duration: 320, easing: "cubic-bezier(0.7, 0, 0.15, 1)", fill: "both" },
    ).finished;
    // Somebody was quicker and has already gone to another screen.
    if (window.location.pathname === path) go();
    const end = performance.now() + 300;
    do await wait(60);
    while (document.querySelector("main .skeleton") && performance.now() < end);
    lettersOf(title).forEach((letter, index) =>
      letter.animate([{}, { fontVariationSettings: weight(60), transform: "translateY(-0.5em)", opacity: 0 }], {
        duration: 220,
        delay: index * 10,
        easing: "ease-in",
        fill: "both",
      }),
    );
    await Promise.all(
      columns.map(
        (column, index) =>
          column.animate([{ transform: "none" }, { transform: "translateY(-101%)" }], {
            duration: 460,
            delay: 80 + index * 45,
            easing: "cubic-bezier(0.7, 0, 0.15, 1)",
            fill: "both",
          }).finished,
      ),
    );
  } finally {
    curtain.remove();
  }
}

const partsOf = (box: Element) => [...box.querySelectorAll<HTMLElement>("h2, form > *, form ~ *, .entry-about")];
const nameOf = (part: HTMLElement) =>
  part.querySelector("input")?.name ?? (part.className || part.tagName);

/**
 * Remembers where the parts of a form are. The returned function is called after the form has
 * changed: old parts glide to their new places, new ones appear, and gone ones fade where they were.
 */
export function flowFrom(box: HTMLElement): (() => void) | null {
  if (!isMotionOn()) return null;
  const before = new Map(
    partsOf(box).map((part) => [
      nameOf(part),
      { rect: part.getBoundingClientRect(), text: part.textContent, copy: part.cloneNode(true) as HTMLElement },
    ]),
  );
  return () => {
    const easing = "cubic-bezier(0.3, 0, 0.1, 1)";
    const frame = box.getBoundingClientRect();
    for (const part of partsOf(box)) {
      const old = before.get(nameOf(part));
      before.delete(nameOf(part));
      const shift = old ? old.rect.top - part.getBoundingClientRect().top : -10;
      // What says something else now comes back from half light, so the form is never empty.
      const light = !old ? 0 : old.text === part.textContent ? 1 : 0.4;
      part.animate(
        [{ transform: `translateY(${shift}px)`, opacity: light }, { transform: "none", opacity: 1 }],
        { duration: 460, easing, fill: "backwards" },
      );
    }
    for (const { rect, copy } of before.values()) {
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      for (const named of copy.querySelectorAll("[id], [name]")) {
        named.removeAttribute("id");
        named.removeAttribute("name");
      }
      copy.style.cssText = `position:absolute;margin:0;top:${rect.top - frame.top}px;left:${rect.left - frame.left}px;width:${rect.width}px`;
      // Beside the form and not in it: React does not know the copy.
      box.append(copy);
      void copy
        .animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-10px)" }], { duration: 200, easing, fill: "both" })
        .finished.finally(() => copy.remove());
    }
  };
}
