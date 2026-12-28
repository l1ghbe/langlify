import { type AnchorHTMLAttributes, type MouseEvent, useSyncExternalStore } from "react";
import { openWithCurtain } from "./motion";

/** Screens have addresses, so "back", reload and bookmarks work. A few addresses need no library. */
export const HOME = "/";
export const TODAY = "/today";
/** Five phrases, for a day without time. */
export const MINUTE = "/minute";
export const PROFILE = "/profile";
export const SETTINGS = "/settings";
/** What to learn. */
export const LEARN = "/learn";
/** pl.case.genitive is shown at /pl/case/genitive. */
export const codePath = (code: string) => `/${code.split(".").map(encodeURIComponent).join("/")}`;

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);

export function navigate(path: string) {
  if (path === window.location.pathname) return;
  window.history.pushState(null, "", path);
  // pushState is silent, so the screens are told in the same way as after "back".
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0);
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  /** The name of the screen behind the link. The link then opens it with a curtain. */
  opens?: { name: string; lang?: string | undefined };
};

/** A real link: opening it in a new tab still works. */
export function Link({ href, opens, ...props }: LinkProps) {
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (opens) void openWithCurtain(event.currentTarget, opens.name, opens.lang, () => navigate(href));
    else navigate(href);
  };
  return <a {...props} href={href} onClick={follow} />;
}
