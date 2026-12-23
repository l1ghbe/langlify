import { expect, test } from "vitest";
import { mayHaveTabs } from "./Skeleton";

test.each(["/", "/pl/cases", "/pl/stories", "/pl/cases/compare", "/pl/exam/b1"])(
  "%s keeps a place for the tabs",
  (path) => expect(mayHaveTabs(path)).toBe(true),
);

test.each(["/today", "/profile", "/pl/keys", "/pl/case/accusative", "/pl/exam/b1/test", "/pl/story/cafe"])(
  "%s has no tabs",
  (path) => expect(mayHaveTabs(path)).toBe(false),
);
