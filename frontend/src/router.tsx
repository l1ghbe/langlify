import { type AnchorHTMLAttributes, type MouseEvent, useSyncExternalStore } from "react";

/** Screens have addresses, so "back", reload and bookmarks work. Three addresses need no library. */
export const HOME = "/";
export const TODAY = "/today";
/** pl.case.genitive is shown at /pl/case/genitive. */
export const topicPath = (code: string) => `/${code.split(".").map(encodeURIComponent).join("/")}`;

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

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/** A real link: opening it in a new tab still works. */
export function Link({ href, ...props }: LinkProps) {
  const follow = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  };
  return <a {...props} href={href} onClick={follow} />;
}
