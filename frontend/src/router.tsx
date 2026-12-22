import { type AnchorHTMLAttributes, type MouseEvent, useSyncExternalStore } from "react";
import { transition } from "./motion";

/** Screens have addresses, so "back", reload and bookmarks work. A few addresses need no library. */
export const HOME = "/";
export const TODAY = "/today";
/** pl.case.genitive is shown at /pl/case/genitive. */
export const codePath = (code: string) => `/${code.split(".").map(encodeURIComponent).join("/")}`;

const listeners = new Set<() => void>();
const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);

/** Where each screen was left, so that "back" returns to the same place. */
const positions = new Map<string, number>();
let shown = window.location.pathname;

function leave() {
  positions.set(shown, window.scrollY);
  shown = window.location.pathname;
}

const showNew = () => {
  for (const tell of listeners) tell();
};

/** The name of a topic in a list grows into the title of its screen, and goes back in the same way. */
const NAME = "[data-morph]";
const title = () => document.querySelector("main :is(.screen-title, .rule-name)");

export function navigate(path: string, link?: Element) {
  if (path === window.location.pathname) return;
  window.history.pushState(null, "", path);
  leave();
  transition(showNew, { top: 0, from: link?.querySelector(NAME), to: title });
}

window.addEventListener("popstate", (event) => {
  const left = shown;
  leave();
  transition(showNew, {
    top: positions.get(window.location.pathname) ?? 0,
    from: title(),
    to: () => document.querySelector(`main a[href="${CSS.escape(left)}"] ${NAME}`),
    // After a swipe the browser has already moved the screen itself.
    isInstant: event.hasUAVisualTransition,
  });
});

// The browser would scroll the old screen before it has left. After a reload it still helps.
window.history.scrollRestoration = "manual";
window.addEventListener("pagehide", () => {
  window.history.scrollRestoration = "auto";
});
window.addEventListener("pageshow", () => {
  window.history.scrollRestoration = "manual";
});

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/** A real link: opening it in a new tab still works. */
export function Link({ href, ...props }: LinkProps) {
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href, event.currentTarget);
  };
  return <a {...props} href={href} onClick={follow} />;
}
