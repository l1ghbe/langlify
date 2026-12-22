import { flushSync } from "react-dom";

/**
 * The switch for all motion. It belongs to the device and not to the user, because it is about the
 * battery: the same person may want motion on a laptop and none on an old phone.
 * "auto" follows the system. A settings page will only have to call setMotion.
 */
export type MotionSetting = "auto" | "on" | "off";

const KEY = "motion";
const SETTINGS: readonly string[] = ["auto", "on", "off"] satisfies MotionSetting[];
const isSetting = (value: string | null): value is MotionSetting =>
  value !== null && SETTINGS.includes(value);

export function motionSetting(): MotionSetting {
  try {
    const saved = localStorage.getItem(KEY);
    return isSetting(saved) ? saved : "auto";
  } catch {
    // Storage can be closed by the browser. The app works without it.
    return "auto";
  }
}

export const isMotionOn = () => document.documentElement.dataset.motion === "on";

const systemReduces = () => window.matchMedia("(prefers-reduced-motion: reduce)");

/** styles.css looks only at this attribute, so there is one place that decides. */
function apply(setting: MotionSetting) {
  const isOn = setting === "auto" ? !systemReduces().matches : setting === "on";
  document.documentElement.dataset.motion = isOn ? "on" : "off";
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
  systemReduces().addEventListener("change", () => apply(motionSetting()));
}

/** How long the old screen may wait for the texts of the new one. */
const PATIENCE = 200;

async function contentReady() {
  const end = performance.now() + PATIENCE;
  while (document.querySelector("main .skeleton") && performance.now() < end) {
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
}

interface Change {
  /** Where the new screen is scrolled to. By default the page stays where it is. */
  top?: number;
  isInstant?: boolean;
  /** The element that grows into another one, for example a name in a list. */
  from?: Element | null;
  /** What it becomes. Looked for when the new screen is there. */
  to?: () => Element | null;
}

const isOnScreen = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight && !element.closest("[inert]");
};

/** Changes the screen, and lets the old one leave smoothly. Without motion it only changes it. */
export function transition(update: () => void, { top, from, to, isInstant }: Change = {}) {
  const change = () => {
    // The new screen has to be there before it is scrolled.
    flushSync(update);
    if (top !== undefined) window.scrollTo(0, top);
  };
  if (isInstant || !isMotionOn() || !document.startViewTransition) {
    change();
    return;
  }
  const named: HTMLElement[] = [];
  const name = (element: Element | null | undefined) => {
    if (!(element instanceof HTMLElement) || !isOnScreen(element)) return;
    element.style.viewTransitionName = "title";
    named.push(element);
  };
  const root = document.documentElement;
  const clear = () => {
    for (const element of named.splice(0)) element.style.viewTransitionName = "";
  };

  name(from);
  root.dataset.leaving = "";
  const moving = document.startViewTransition(async () => {
    const isMorph = named.length > 0;
    clear();
    change();
    await contentReady();
    const target = isMorph ? to?.() : null;
    name(target);
    // It arrives from its old place, so it does not rise as well.
    if (target instanceof HTMLElement) target.style.animation = "none";
  });
  // A quick second press skips the first transition. That is fine, the screen has changed anyway.
  moving.ready.catch(() => {});
  void moving.finished
    .catch(() => {})
    .then(() => {
      clear();
      delete root.dataset.leaving;
    });
}
