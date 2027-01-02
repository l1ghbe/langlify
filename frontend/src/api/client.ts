import type { Language } from "../i18n";

/** A language that can be learned. */
export interface LearnedLanguage {
  code: string;
  /** In the language itself: "polski". */
  name: string;
  title: Record<Language, string>;
  hello: string;
  about: Record<Language, string>;
  flag: Flag;
  /** One line that makes the language interesting. */
  fact: Record<Language, string>;
}

export interface Flag {
  direction: "rows" | "columns";
  bands: { color: string; size: number }[];
}

/** Short facts about a language. */
export interface LanguagePage {
  code: string;
  name: string;
  title: string;
  hello: string;
  flag: Flag;
  lead: string;
  numbers: { value: string; label: string }[];
  places: { name: string; note: string }[];
  words: { word: string; meaning: string; note: string }[];
  history: { when: string; text: string }[];
  famous: { title: string; text: string }[];
  links: { title: string; url: string }[];
  checked_on: string;
}

export interface Me {
  product_name: string;
  base_language: Language;
  ui_language: Language;
  /** null: the user has not chosen what to learn. */
  target_language: string | null;
  /** null: the user has not chosen where to start. */
  level: string | null;
  /** The exam the user prepares for. */
  exam: string | null;
  /** The first day of a session, "2027-03-06". null: not decided yet. */
  exam_date: string | null;
  name: string;
  email: string | null;
  /** false: signs in only through Google. */
  has_password: boolean;
  created_at: string;
}

/** What to do today in one language. */
export interface LanguagePlan {
  language: string;
  level: string | null;
  /** Different phrases answered today. */
  done: number;
  due: number;
  /** How many of them one repetition has. */
  due_now: number;
  /** The names of the topics with the most phrases to repeat. */
  due_topics: string[];
  next_topic: {
    topic: string;
    name: string;
    level: string;
    /** The address of a part names its level only when the topic has several parts. */
    has_parts: boolean;
    is_started: boolean;
    left: number;
  } | null;
  is_level_done: boolean;
  /** Nothing waits, and about ten minutes are behind. */
  is_enough: boolean;
}

export type MeChanges = Partial<
  Pick<Me, "name" | "base_language" | "level" | "exam" | "exam_date"> & {
    /** null: the same as the language of explanations. */
    ui_language: Language | null;
  }
>;

export interface Exercise {
  id: string;
  /** The code and the name of its topic. */
  skill: string;
  topic: string;
  /** What is chosen, the ending of a word or the word itself, or what is done with a sentence. */
  kind: "ending" | "word" | "sound" | "reply" | "order" | "correct" | "translate" | "listen";
  before: string;
  after: string;
  options: string[];
  /** sound, reply: what is read aloud before the answer. */
  say: string | null;
  /** order, listen: the words, mixed. */
  tiles: string[];
  /** correct: the sentence with one wrong word. */
  wrong: string | null;
  /** translate: the words to use. */
  hint: string | null;
  translation: string;
  /** The translation would answer the question, so it opens only on request. */
  is_translation_hidden: boolean;
  state: "new" | "due" | "again" | "waiting" | "done";
  /** What its topic has to read. */
  page: "rule" | "words" | "letters";
}

/** A topic at one level. Its code opens the page and the exercises. */
export interface Part {
  code: string;
  level: string;
  title: string | null;
  /** 0: the part is not written yet. */
  total: number;
  answered: number;
  due: number;
  /** Optional phrases: the topic is finished without them. */
  more: number;
  more_answered: number;
}

export interface Topic {
  code: string;
  name: string;
  title: string;
  example: Example;
  parts: Part[];
  /** All parts together. */
  total: number;
  answered: number;
  due: number;
}

export interface Level {
  code: string;
  title: string;
  about: string;
  /** The answer to "Where do you start?" */
  start: string;
  /** A few parts that together let the user do one thing. Codes, in the recommended order. */
  stages: { title: string; parts: string[] }[];
  /** What the level means, and a test of it. */
  has_page: boolean;
}

export interface LevelArea {
  code: string;
  title: string;
  /** The texts are read aloud. */
  is_heard: boolean;
  questions: number;
  tasks: ExamTask[];
}

/** By the code of a part, then by the task and the question. */
export type LevelAnswers = Record<string, Record<string, string>>;

export interface LevelTry {
  taken_at: string;
  areas: { code: string; right: number; answers: Record<string, string>; results: ExamAnswer[] }[];
  /** Codes of topics, the ones with more mistakes first. */
  to_repeat: string[];
}

export interface LevelPage {
  code: string;
  title: string;
  about: string;
  beyond: string;
  pass_percent: number;
  groups: { title: string; items: { text: string; example: string; topics: string[]; stories: string[] }[] }[];
  links: { title: string; url: string }[];
  /** Empty: a mock exam checks this level. */
  areas: LevelArea[];
  latest: LevelTry | null;
  /** Something to write and to say. */
  prompts: ExamPrompt[];
}

/** A goal, not a level. */
export interface Exam {
  code: string;
  level: string;
  title: string;
  /** The answer to "Where do you start?" */
  start: string;
  /** Codes of the parts that can be practised. */
  practice: string[];
  /** Ids of the mock tests. */
  tests: string[];
}

/** Where the user starts, and the exam if there is one. */
export interface Start {
  level: string;
  exam: string | null;
}

/** What to know: a topic of the app, or a title if there is no such topic. */
export interface ExamItem {
  topic: string | null;
  title: string | null;
  example: string | null;
  /** Topics that cover a part of the title. */
  topics: string[];
}

export interface ExamPage {
  title: string;
  about: string;
  checked_on: string;
  notice: string | null;
  written_minutes: number;
  oral_minutes: number;
  pass_percent: number;
  sessions: { first: string; last: string }[];
  parts: {
    code: string;
    name: string;
    title: string;
    minutes: number;
    points: number;
    about: string;
    has_practice: boolean;
  }[];
  groups: { title: string; items: ExamItem[] }[];
  links: { title: string; url: string }[];
}

export interface ExamLine {
  speaker: string | null;
  text: string;
}

export interface ExamTask {
  id: string;
  title: string;
  lines: ExamLine[];
  /** Without options the answer is typed. */
  /** `prompt`: a situation in the language that the user knows. */
  questions: { id: string; text: string; prompt: string | null; options: string[] }[];
}

export interface ExamDraft {
  text: string;
  /** Numbers of the ticked points of the checklist. */
  checked: number[];
}

export interface ExamPrompt {
  id: string;
  title: string;
  minutes: number;
  /** null: it is said, not written. */
  words: number | null;
  task: string;
  points: string[];
  phrases: { text: string; translation: string }[];
  checklist: string[];
  sample: string[];
  draft: ExamDraft;
}

export interface ExamPracticeData {
  code: string;
  name: string;
  title: string;
  how: string[];
  /** Either texts with questions, or prompts. */
  tasks: ExamTask[];
  prompts: ExamPrompt[];
}

export interface ExamAnswer {
  id: string;
  is_right: boolean;
  answer: string;
  why: string;
}

export interface StoryCard {
  code: string;
  level: string;
  title: string;
  about: string;
  /** How many steps are behind. */
  step: number;
  total: number;
  is_completed: boolean;
}

export interface StoryStep {
  kind: "line" | "answer";
  speaker: string | null;
  /** null: not answered yet. */
  text: string | null;
  translation: string;
  prompt: string | null;
  before: string;
  after: string;
  /** Without options the answer is typed. An empty one means "no ending". */
  options: string[];
}

export interface Story extends StoryCard {
  steps: StoryStep[];
}

export interface StoryResult {
  verdict: "correct" | "missing_marks" | "wrong";
  text: string;
  why: string;
}

/** All endings of a section. The forms are in the order of the columns. */
export interface EndingsSheet {
  title: string;
  about: string;
  columns: string[];
  rows: { code: string; signals: string; singular: string[]; plural: string[]; tip: string }[];
}

/** One word in every topic of a section. */
export interface Comparison {
  title: string;
  about: string;
  topics: { code: string; cue: string }[];
  words: {
    word: string;
    translation: string;
    /** In the order of the topics. */
    forms: { text: string; translation: string; note: string | null }[];
  }[];
  sheet: EndingsSheet | null;
}

/** A few verbs in all tenses, on one line. */
export interface Tenses {
  title: string;
  about: string;
  persons: { word: string; meaning: string }[];
  tenses: {
    topic: string | null;
    place: "past" | "now" | "future" | "would";
    name: string;
    title: string;
    when: string;
    signals: string;
  }[];
  verbs: {
    verb: string;
    meaning: string;
    note: string;
    /** In the order of the tenses. The forms are in the order of the persons. */
    tenses: { forms: string[][]; text: string; translation: string }[];
  }[];
}

export interface TestPart {
  code: string;
  title: string;
  minutes: number;
  questions: number;
  state: "waiting" | "running" | "done";
  seconds_left: number | null;
  /** Empty until the time of this part has started. */
  tasks: ExamTask[];
  /** The key is the task and the question: "notices/a". */
  answers: Record<string, string>;
  /** null until the whole test is finished. */
  right: number | null;
  results: ExamAnswer[];
}

/** A mock exam: the latest try, and the results of the ones before. */
export interface ExamTest {
  title: string;
  pass_percent: number;
  /** As long as the real exam. */
  is_full: boolean;
  is_started: boolean;
  is_finished: boolean;
  parts: TestPart[];
  earlier: { started_at: string; right: Record<string, number> }[];
}

export interface ExamGoal {
  exam: string;
  exam_date: string | null;
}

export interface Section {
  code: string;
  title: string;
  about: string;
  has_comparison: boolean;
  has_sheet: boolean;
  has_tenses: boolean;
  topics: Topic[];
}

/** The parts that match are in brackets in both: "r[ę]ka", "р[у]ка". */
export interface KeyPair {
  word: string;
  meaning: string;
}

export interface FoundKey {
  sign: string;
  title: string;
  answer: string;
  rule: string;
  limit: string;
  /** Words that do not follow the pattern. */
  exceptions: KeyPair[];
  opens: KeyPair[];
}

/** A pattern that opens many words at once. */
export interface LanguageKey {
  code: string;
  pairs: KeyPair[];
  word: string;
  options: string[];
  /** null: not guessed yet. */
  found: FoundKey | null;
}

/** What a form in a phrase means: "ging", "went", from "gehen". */
export interface WordMeaning {
  meaning: string;
  base: string | null;
}

export interface HomeData {
  language: string;
  letters: string;
  /** Every word in a phrase can be pressed to see what it means. */
  has_glossary: boolean;
  due: number;
  /** How many of them one repetition has. */
  due_now: number;
  /** Every topic of the level is done: check it, or go to the level named here. */
  checkpoint: { kind: "test" | "again" | "exam" | "next"; level: string } | null;
  /** The code of a part. */
  next_topic: { code: string; name: string; is_started: boolean } | null;
  levels: Level[];
  exams: Exam[];
  sections: Section[];
  stories: StoryCard[];
  /** total 0: this pair of languages has no keys yet. */
  keys: { found: number; total: number };
  /** A word that has been met, tied to a word of another language. Another one every day. */
  hook: { word: string; meaning: string; note: string; code: string } | null;
  /** Every language with answers. The open one is the first. */
  plan: LanguagePlan[];
}

export interface Skill {
  code: string;
  level: string;
  title: string;
  exercises: Exercise[];
}

/** The part that changes is in brackets: "Piję kaw[ę]." */
export interface Example {
  text: string;
  translation: string;
}

export interface RulePoint {
  text: string;
  example: Example;
}

export interface SignalWord {
  word: string;
  kind: "verb" | "preposition";
  meaning: string;
  example: Example;
  contrast: RulePoint | null;
}

export interface EndingRow {
  who: string;
  /** null: the form is the dictionary one. */
  base: string | null;
  form: string;
  note: string;
}

/** Something to say in life, ready to use. */
export interface PagePhrase {
  text: string;
  translation: string;
  note: string | null;
}

export interface WordList {
  kind: "words";
  name: string;
  title: string;
  about: string;
  words: {
    word: string;
    /** Only for a noun with a singular. */
    gender: "m" | "f" | "n" | null;
    /** An adjective: masculine, feminine, neuter. */
    forms: string[] | null;
    /** The colour itself, for the names of colours. */
    swatch: string | null;
    meaning: string;
    note: string | null;
    example: Example;
  }[];
  phrases: PagePhrase[];
}

/** How to read: letters, pairs of letters or whole words. */
export interface LetterPage {
  kind: "letters";
  name: string;
  title: string;
  about: string;
  groups: {
    title: string;
    about: string | null;
    letters: { sign: string; sound: string; example: Example; note: string | null }[];
  }[];
  phrases: PagePhrase[];
}

/** One model verb: a row for every person, with the pronoun as its note. */
export interface VerbTable {
  verb: string;
  meaning: string;
  note: string;
  rows: EndingRow[];
}

export interface RuleTable {
  title: string;
  note: string | null;
  rows: { who: string; base: string | null; form: string; note: string | null }[];
}

export interface Rule {
  kind: "rule";
  name: string;
  title: string;
  idea: RulePoint;
  when: RulePoint[];
  signals: SignalWord[];
  /** Empty for a verb. */
  singular: EndingRow[];
  plural: EndingRow[];
  /** Empty for a noun. */
  verbs: VerbTable[];
  /** Anything else: numbers, hours, what changes next to a noun. */
  tables: RuleTable[];
  traps: RulePoint[];
  phrases: PagePhrase[];
}

export interface AttemptResult {
  verdict: "correct" | "missing_marks" | "wrong";
  accepted: string;
  solution: string;
  reason: string;
  returns_in_days: number | null;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** A word for the program, like "email_taken". */
    readonly code: string | null,
  ) {
    super(message);
  }
}

/** The session is over: nothing can be read until the user signs in again. */
export const SIGNED_OUT = "signed-out";

let refreshing: Promise<boolean> | null = null;

/** Asks for new tokens. Requests that fail together wait for one answer. */
function refresh(): Promise<boolean> {
  refreshing ??= fetch("/api/auth/refresh", { method: "POST" })
    .then((response) => {
      // No answer or a broken server does not mean that the session is over.
      if (response.status >= 500) throw new Error(`refresh: ${response.status}`);
      return response.ok;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request<Result>(
  path: string,
  method = "GET",
  body?: unknown,
  keepalive = false,
): Promise<Result> {
  const send = () =>
    fetch(`/api${path}`, {
      method,
      keepalive,
      ...(body === undefined
        ? {}
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  let response = await send();
  // The access token lives for a few minutes. A wrong password is also 401, but only at sign-in.
  if (response.status === 401 && path !== "/auth/sign-in") {
    if (await refresh()) response = await send();
    if (response.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
  }
  if (!response.ok) {
    const answer = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    const code = typeof answer?.detail === "string" ? answer.detail : null;
    throw new ApiError(`${method} ${path}: ${response.status}`, response.status, code);
  }
  // 204: saved, and there is nothing to read.
  if (response.status === 204) return undefined as Result;
  return response.json() as Promise<Result>;
}

export const api = {
  /** The name of the app: the only thing to know before signing in. */
  app: () => request<{ product_name: string; has_google: boolean }>("/app"),
  languages: () => request<LearnedLanguage[]>("/languages"),
  language: (code: string) => request<LanguagePage>(`/languages/${encodeURIComponent(code)}`),
  /** Everything else follows the language, so it goes alone. */
  learn: (code: string) => request<Me>("/me", "PATCH", { target_language: code }),
  /** null: nobody has signed in. */
  me: () =>
    request<Me>("/me").catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }),
  signUp: (sent: { name: string; email: string; password: string; base_language: Language }) =>
    request<Me>("/auth/sign-up", "POST", sent),
  signIn: (sent: { email: string; password: string }) =>
    request<Me>("/auth/sign-in", "POST", sent),
  /** The password of the account with the same email, once. Who it is the server knows from Google. */
  joinGoogle: (password: string) => request<Me>("/auth/google/join", "POST", { password }),
  signOut: () => request<void>("/auth/sign-out", "POST"),
  changePassword: (current: string, next: string) =>
    request<void>("/auth/password", "POST", { current, new: next }),
  /** The email instead of the password: this account opens only through Google. */
  deleteAccount: (proof: { password: string } | { email: string }) =>
    request<void>("/auth/delete-account", "POST", proof),
  setMe: (changes: MeChanges) => request<Me>("/me", "PATCH", changes),
  /** The language goes with the level: another tab may have opened another language. */
  setStart: (start: Start, language: string | null) => request<Me>("/me", "PATCH", { ...start, language }),
  setGoal: (goal: ExamGoal) => request<Me>("/me", "PATCH", goal),
  level: (code: string) => request<LevelPage>(`/levels/${code}`),
  saveLevelDraft: (code: string, prompt: string, draft: ExamDraft) =>
    request<ExamDraft>(`/levels/${code}/prompts/${prompt}/draft`, "PUT", draft),
  takeLevelTest: (code: string, answers: LevelAnswers) =>
    request<LevelPage>(`/levels/${code}/test`, "POST", { answers }),
  exam: (code: string) => request<ExamPage>(`/exams/${code}`),
  examPractice: (code: string, part: string) =>
    request<ExamPracticeData>(`/exams/${code}/parts/${part}`),
  saveDraft: (code: string, part: string, prompt: string, draft: ExamDraft) =>
    request<ExamDraft>(`/exams/${code}/parts/${part}/prompts/${prompt}/draft`, "PUT", draft),
  checkExamTask: (code: string, part: string, task: string, answers: Record<string, string>) =>
    request<ExamAnswer[]>(`/exams/${code}/parts/${part}/tasks/${task}/check`, "POST", { answers }),
  keys: () => request<LanguageKey[]>("/keys"),
  guessKey: (code: string, answer: string) =>
    request<{ is_right: boolean; found: FoundKey }>(`/keys/${code}/guess`, "POST", { answer }),
  story: (code: string) => request<Story>(`/stories/${code}`),
  answerStory: (code: string, step: number, answer: string) =>
    request<StoryResult>(`/stories/${code}/steps/${step}/answer`, "POST", { answer }),
  saveStory: (code: string, step: number) =>
    request<void>(`/stories/${code}/progress`, "PUT", { step }),
  tenses: (section: string) => request<Tenses>(`/sections/${section}/tenses`),
  comparison: (section: string) => request<Comparison>(`/sections/${section}/comparison`),
  examTest: (code: string, test: string) => request<ExamTest>(`/exams/${code}/tests/${test}`),
  startTestPart: (code: string, test: string, part: string) =>
    request<ExamTest>(`/exams/${code}/tests/${test}/parts/${part}/start`, "POST"),
  saveTestAnswers: (
    code: string,
    test: string,
    part: string,
    sent: { answers: Record<string, string>; is_finished: boolean },
    /** The page is closing, and the answers still have to arrive. */
    isLeaving = false,
  ) => request<ExamTest>(`/exams/${code}/tests/${test}/parts/${part}/answers`, "PUT", sent, isLeaving),
  dropTest: (code: string, test: string) => request<ExamTest>(`/exams/${code}/tests/${test}`, "DELETE"),
  words: (language: string) =>
    request<Record<string, WordMeaning>>(`/languages/${encodeURIComponent(language)}/words`),
  /** The plan is for today, and only the browser knows when the day of the user starts. */
  home: () => request<HomeData>(`/home?offset=${new Date().getTimezoneOffset()}`),
  due: () => request<Exercise[]>("/reviews/due"),
  skill: (code: string) => request<Skill>(`/skills/${encodeURIComponent(code)}`),
  moreOf: (code: string) => request<Skill>(`/skills/${encodeURIComponent(code)}?more=true`),
  rule: (code: string) => request<Rule | WordList | LetterPage>(`/skills/${encodeURIComponent(code)}/rule`),
  report: (exercise_id: string, comment: string) =>
    request<void>("/reports", "POST", { exercise_id, comment }),
  answer: (id: string, answer: string) =>
    request<AttemptResult>(`/exercises/${encodeURIComponent(id)}/attempts`, "POST", { answer }),
};
