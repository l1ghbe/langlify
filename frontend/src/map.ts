import type { Exam, HomeData, LanguagePlan, Level, Part, Section, StoryCard, Topic } from "./api/client";
import { HOME, LEARN, MINUTE, PROFILE, SETTINGS, TODAY, codePath } from "./router";

/** A topic with one part opens it at once, so both have the same address. */
export const partPath = (topic: Topic, part: Part) =>
  topic.parts.length > 1 ? `${codePath(topic.code)}/${part.level.toLowerCase()}` : codePath(topic.code);

/** The phrases have their own address, so the same link always opens the same screen. */
export const practicePath = (topic: Topic, part: Part) => `${partPath(topic, part)}/practice`;

/** The same addresses for a topic of another language, whose map is not here. */
export function plannedPath(next: NonNullable<LanguagePlan["next_topic"]>) {
  const path = next.has_parts ? `${codePath(next.topic)}/${next.level.toLowerCase()}` : codePath(next.topic);
  return next.is_started ? `${path}/practice` : path;
}

export const morePath = (topic: Topic, part: Part) => `${partPath(topic, part)}/more`;

export const topicsOf = (home: HomeData) => home.sections.flatMap((section) => section.topics);

export interface Place {
  topic: Topic;
  part: Part;
}

/** Parts come inside topics. Levels have only their codes, in the order of the roadmap. */
export const placesByCode = (home: HomeData) =>
  new Map<string, Place>(
    topicsOf(home).flatMap((topic) => topic.parts.map((part) => [part.code, { topic, part }])),
  );

export type Screen =
  | { kind: "home" }
  | { kind: "today" }
  | { kind: "minute" }
  | { kind: "profile" }
  | { kind: "settings" }
  | { kind: "learn" }
  | { kind: "topics" }
  | { kind: "section"; section: Section }
  | { kind: "comparison"; section: Section }
  | { kind: "sheet"; section: Section }
  | { kind: "tenses"; section: Section }
  | { kind: "keys" }
  | { kind: "language" }
  | { kind: "stories" }
  | { kind: "story"; story: StoryCard }
  | { kind: "level"; level: Level }
  | { kind: "levelTest"; level: Level }
  | { kind: "levelPrompt"; level: Level; prompt: string }
  | { kind: "exam"; exam: Exam }
  | { kind: "examTest"; exam: Exam; test: string }
  | { kind: "examPart"; exam: Exam; part: string; task: string | null }
  | { kind: "topic"; topic: Topic }
  | { kind: "part"; topic: Topic; part: Part }
  | { kind: "practice"; topic: Topic; part: Part }
  | { kind: "more"; topic: Topic; part: Part }
  | { kind: "unknown" };

/** The first test has the short address, which is in bookmarks already. */
export const testPath = (exam: Exam, test = exam.tests[0]) =>
  test === exam.tests[0] ? `${codePath(exam.code)}/test` : `${codePath(exam.code)}/test/${test}`;

export const levelPath = (home: HomeData, level: Level) =>
  codePath(`${home.language}.level.${level.code.toLowerCase()}`);

export const levelTestPath = (home: HomeData, level: Level) => `${levelPath(home, level)}/test`;

export const levelPromptPath = (home: HomeData, level: Level, prompt: string) =>
  `${levelPath(home, level)}/practice/${prompt}`;

export const comparisonPath = (section: { code: string }) => `${codePath(section.code)}/compare`;

export const sheetPath = (section: { code: string }) => `${codePath(section.code)}/endings`;

export const tensesPath = (section: { code: string }) => `${codePath(section.code)}/tenses`;

/** The story to offer: the one left in the middle, or the next one that is not too hard. */
export function nextStory(home: HomeData, level: string | null): StoryCard | undefined {
  const codes = home.levels.map((item) => item.code);
  const place = (story: StoryCard) => codes.indexOf(story.level);
  const mine = level === null ? -1 : codes.indexOf(level);
  const ahead = home.stories.filter((story) => !story.is_completed && place(story) <= mine);
  return (
    home.stories.find((story) => story.step > 0 && story.step < story.total) ??
    ahead.find((story) => place(story) === mine) ??
    ahead[0]
  );
}

export const storiesPath = (home: HomeData) => codePath(`${home.language}.stories`);

/** All sections on one screen: a phone has no place for a tab for each. */
export const topicsPath = (home: HomeData) => codePath(`${home.language}.topics`);

/** Facts about the language itself. */
export const languagePath = (home: HomeData) => codePath(`${home.language}.about`);

export const keysPath = (home: HomeData) => codePath(`${home.language}.keys`);

/** Which screen an address means. The addresses come from the content of the language. */
export function findScreen(home: HomeData, path: string): Screen {
  if (path === HOME) return { kind: "home" };
  if (path === TODAY) return { kind: "today" };
  if (path === MINUTE) return { kind: "minute" };
  if (path === PROFILE) return { kind: "profile" };
  if (path === SETTINGS) return { kind: "settings" };
  if (path === LEARN) return { kind: "learn" };
  if (path === topicsPath(home)) return { kind: "topics" };
  if (path === languagePath(home)) return { kind: "language" };
  const section = home.sections.find((item) => codePath(item.code) === path);
  if (section) return { kind: "section", section };
  if (home.keys.total > 0 && path === keysPath(home)) return { kind: "keys" };
  if (home.stories.length > 0 && path === storiesPath(home)) return { kind: "stories" };
  const story = home.stories.find((item) => codePath(item.code) === path);
  if (story) return { kind: "story", story };
  const compared = home.sections.find((item) => item.has_comparison && comparisonPath(item) === path);
  if (compared) return { kind: "comparison", section: compared };
  const withSheet = home.sections.find((item) => item.has_sheet && sheetPath(item) === path);
  if (withSheet) return { kind: "sheet", section: withSheet };
  const withTenses = home.sections.find((item) => item.has_tenses && tensesPath(item) === path);
  if (withTenses) return { kind: "tenses", section: withTenses };
  for (const level of home.levels.filter((item) => item.has_page)) {
    if (path === levelPath(home, level)) return { kind: "level", level };
    if (path === levelTestPath(home, level)) return { kind: "levelTest", level };
    const start = levelPromptPath(home, level, "");
    if (path.startsWith(start)) return { kind: "levelPrompt", level, prompt: path.slice(start.length) };
  }
  const exam = home.exams.find((item) => codePath(item.code) === path);
  if (exam) return { kind: "exam", exam };
  for (const item of home.exams)
    for (const test of item.tests)
      if (path === testPath(item, test)) return { kind: "examTest", exam: item, test };
  for (const item of home.exams)
    for (const part of item.practice) {
      const partAddress = `${codePath(item.code)}/${part}`;
      if (path === partAddress) return { kind: "examPart", exam: item, part, task: null };
      if (path.startsWith(`${partAddress}/`))
        return { kind: "examPart", exam: item, part, task: path.slice(partAddress.length + 1) };
    }
  for (const topic of topicsOf(home)) {
    if (topic.parts.length > 1 && topic.total > 0 && codePath(topic.code) === path)
      return { kind: "topic", topic };
    const part = topic.parts.find((item) => item.total > 0 && partPath(topic, item) === path);
    if (part) return { kind: "part", topic, part };
    const practised = topic.parts.find(
      (item) => item.total > 0 && practicePath(topic, item) === path,
    );
    if (practised) return { kind: "practice", topic, part: practised };
    const extended = topic.parts.find((item) => item.more > 0 && morePath(topic, item) === path);
    if (extended) return { kind: "more", topic, part: extended };
  }
  return { kind: "unknown" };
}
