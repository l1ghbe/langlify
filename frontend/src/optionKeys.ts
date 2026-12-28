import { useEffect, useRef } from "react";

/** 1, 2 and 3 choose an option, so a whole topic can be done from the keyboard. */
export function useOptionKeys(count: number, isActive: boolean, onPick: (index: number) => void) {
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  useEffect(() => {
    if (!isActive) return;
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const { target } = event;
      // Digits belong to a text field, and to a dialog that is open above the exercise.
      if (target instanceof Element && target.closest("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector("dialog[open]")) return;
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < count) pick.current(index);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [count, isActive]);
}
