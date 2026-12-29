import { expect, test } from "vitest";
import { inStrips, linesFor } from "./letters";

const widthOf = (line: string) => line.length * 0.4;

test("a greeting takes two lines on a phone and one on a wide screen", () => {
  expect(linesFor("Hallo, Анна!", { x: 0, y: 0, width: 340, height: 220 }, widthOf).lines).toEqual(["Hallo,", "Анна!"]);
  expect(linesFor("Hallo, Анна!", { x: 0, y: 0, width: 900, height: 200 }, widthOf).lines).toEqual(["Hallo, Анна!"]);
  expect(linesFor("こんにちは！", { x: 0, y: 0, width: 340, height: 220 }, widthOf).lines).toHaveLength(1);
});

test("letters go to the same part of the next word, and none is lost", () => {
  const points = Array.from({ length: 50 }, (_, index) => ({ x: (index * 37) % 100, y: (index * 13) % 40 }));
  const sorted = inStrips(points, 7);
  expect(new Set(sorted)).toEqual(new Set(points));
  expect(Math.max(...sorted.slice(0, 7).map(({ x }) => x))).toBeLessThan(Math.min(...sorted.slice(-7).map(({ x }) => x)));
});
