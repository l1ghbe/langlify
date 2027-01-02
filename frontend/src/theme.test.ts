import { afterEach, expect, test, vi } from "vitest";
import { setTheme, startTheme, themeSetting } from "./theme";

const shown = () => document.documentElement.dataset.theme;

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

/** A system that can change its mind in the evening. */
function stubSystem(isLight: boolean) {
  const system = { matches: isLight, listener: () => {}, addEventListener: (_: string, run: () => void) => { system.listener = run; } };
  vi.stubGlobal("matchMedia", () => system);
  return system;
}

test("the theme follows the system until somebody chooses", () => {
  const system = stubSystem(true);
  startTheme();
  expect(shown()).toBe("light");
  system.matches = false;
  system.listener();
  expect(shown()).toBe("dark");
});

test("a chosen theme stays when the system changes", () => {
  const system = stubSystem(false);
  startTheme();
  setTheme("light");
  system.listener();
  expect(shown()).toBe("light");
  expect(themeSetting()).toBe("light");
});

test("a broken saved value means the system", () => {
  localStorage.setItem("theme", "pink");
  expect(themeSetting()).toBe("auto");
});
