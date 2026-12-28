import { expect, test } from "vitest";
import { linesFor } from "./letters";

const widthOf = (line: string) => line.length * 0.4;

test("a greeting takes two lines on a phone and one on a wide screen", () => {
  expect(linesFor("Hallo, Анна!", { x: 0, y: 0, width: 340, height: 220 }, widthOf).lines).toEqual(["Hallo,", "Анна!"]);
  expect(linesFor("Hallo, Анна!", { x: 0, y: 0, width: 900, height: 200 }, widthOf).lines).toEqual(["Hallo, Анна!"]);
  expect(linesFor("こんにちは！", { x: 0, y: 0, width: 340, height: 220 }, widthOf).lines).toHaveLength(1);
});
