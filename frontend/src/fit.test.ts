import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, "fonts");
});

test("a wide letter takes more place than a narrow one", async () => {
  // jsdom has no fonts: "m" is 0.6 of the font size here, everything else 0.2.
  const measureText = (line: string) => ({
    width: [...line].reduce((sum, letter) => sum + (letter === "m" ? 60 : 20), 0),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ measureText } as never);
  Object.defineProperty(document, "fonts", { configurable: true, value: new EventTarget() });
  const { widthOf } = await import("./fit");
  expect(widthOf("mm")).toBeCloseTo(1.24);
  expect(widthOf("ii")).toBeCloseTo(0.44);
});
