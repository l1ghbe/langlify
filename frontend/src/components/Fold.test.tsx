import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Fold } from "./Fold";

const width = (isPhone: boolean) =>
  vi.stubGlobal("matchMedia", () => ({
    matches: isPhone,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("a part of a long page is closed on a phone and open on a wide screen", () => {
  const part = (
    <Fold title="Еда" note="Пройдено 1 из 4" isOpen={false}>
      <p>Закажешь кофе</p>
    </Fold>
  );
  width(true);
  const { container } = render(part);
  expect(container.querySelector("details")?.open).toBe(false);
  expect(screen.getByRole("heading", { name: "Еда" }).closest("summary")).toBeTruthy();
  cleanup();

  width(false);
  const wide = render(part).container;
  expect(wide.querySelector("details")).toBeNull();
  expect(screen.getByText("Пройдено 1 из 4")).toBeTruthy();
});
