import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Title } from "./components/Title";
import { isMotionOn, motionSetting, openWithCurtain, setMotion, startMotion } from "./motion";

let reduces = false;
beforeEach(() => {
  reduces = false;
  localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.stubGlobal("matchMedia", () => ({ matches: reduces, addEventListener: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.motion;
});

test("motion follows the system until it is chosen", () => {
  reduces = true;
  startMotion();
  expect(isMotionOn()).toBe(false);
  setMotion("on");
  expect(isMotionOn()).toBe(true);
  startMotion();
  expect(isMotionOn()).toBe(true);
});

test("the address changes the setting and becomes clean again", () => {
  window.history.replaceState(null, "", "/pl/cases?motion=off");
  startMotion();
  expect(motionSetting()).toBe("off");
  expect(window.location.href).toMatch(/\/pl\/cases$/);
});

test("without motion a screen opens at once and there is no curtain", () => {
  setMotion("off");
  const go = vi.fn();
  void openWithCurtain(document.body, "biernik", "pl", go);
  expect(go).toHaveBeenCalledOnce();
  expect(document.querySelector(".curtain")).toBeNull();
});

test("a title made of letters is still one text", () => {
  render(<Title text="Два слова" />);
  expect(screen.getByRole("heading", { name: "Два слова" }).textContent).toBe("Два слова");
});
