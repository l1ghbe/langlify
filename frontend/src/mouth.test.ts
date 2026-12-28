import { expect, test } from "vitest";
import { outlineOfTongue, shapeOf } from "./mouth";

test("lips close on m, b and p and open on vowels, in every alphabet", () => {
  for (const letter of "mBpмБп") expect(shapeOf(letter)?.open).toBe(0);
  for (const letter of "aÁąаЯ") expect(shapeOf(letter)?.open).toBe(1);
  expect(shapeOf("こ")?.open).toBeGreaterThan(0.5);
  expect(shapeOf("ł")?.open).toBeGreaterThan(0);
  for (const sign of " ,!¡") expect(shapeOf(sign)).toBeNull();
});

test("the tongue ends in a tip and is as wide as the form", () => {
  const points = [...outlineOfTongue(400, 600, 200, 0, 0).body.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
  const at = (from: number, to: number) => points.filter(([, y]) => y! >= from && y! <= to).map(([x]) => x!);
  expect(Math.min(...at(200, 400))).toBe(0);
  expect(Math.max(...at(200, 400))).toBe(400);
  expect(new Set(at(600, 600))).toEqual(new Set([200]));
});
