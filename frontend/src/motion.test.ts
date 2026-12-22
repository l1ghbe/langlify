import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { isMotionOn, motionSetting, setMotion, startMotion, transition } from "./motion";

let reduces = false;

beforeEach(() => {
  reduces = false;
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  window.matchMedia = vi.fn(
    () => ({ matches: reduces, addEventListener: vi.fn() }) as unknown as MediaQueryList,
  );
});

afterEach(() => {
  Reflect.deleteProperty(document, "startViewTransition");
});

test("follows the system until the user decides", () => {
  startMotion();
  expect(isMotionOn()).toBe(true);
  reduces = true;
  startMotion();
  expect(isMotionOn()).toBe(false);
  setMotion("on");
  startMotion();
  expect(isMotionOn()).toBe(true);
});

test("an address changes the setting and does not keep it", () => {
  window.history.replaceState(null, "", "/pl/cases?motion=off");
  startMotion();
  expect(isMotionOn()).toBe(false);
  expect(motionSetting()).toBe("off");
  expect(window.location.pathname + window.location.search).toBe("/pl/cases");
});

test("an unknown value changes nothing", () => {
  window.history.replaceState(null, "", "/?motion=fast");
  startMotion();
  expect(motionSetting()).toBe("auto");
  expect(isMotionOn()).toBe(true);
});

test("without motion a screen changes at once, with motion the browser moves it", async () => {
  const start = vi.fn((update: () => Promise<void>) => {
    const done = update();
    return { ready: done, finished: done };
  });
  Object.assign(document, { startViewTransition: start });
  const update = vi.fn();
  setMotion("off");
  transition(update);
  expect(update).toHaveBeenCalledTimes(1);
  expect(start).not.toHaveBeenCalled();

  setMotion("on");
  transition(update);
  expect(start).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledTimes(2);
  await vi.waitFor(() => expect(document.documentElement.dataset.leaving).toBeUndefined());
});
