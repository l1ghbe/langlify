import { useSyncExternalStore } from "react";

/** The same width as in styles.css, where the bar takes the place of the tabs. */
const phone = () => window.matchMedia?.("(max-width: 599px)");

const subscribe = (onChange: () => void) => {
  const query = phone();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};

export const useIsPhone = () => useSyncExternalStore(subscribe, () => phone()?.matches ?? false);
