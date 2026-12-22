import type { Language } from "../i18n";

export interface Me {
  product_name: string;
  base_language: Language;
  ui_language: Language;
}

export interface Exercise {
  id: string;
  before: string;
  after: string;
  options: string[];
  translation: string;
  state: "new" | "due" | "waiting" | "done";
}

export interface Topic {
  code: string;
  name: string;
  title: string;
}

export interface Skill {
  code: string;
  level: string;
  title: string;
  exercises: Exercise[];
}

/** The ending is in brackets: "Piję kaw[ę]." */
export interface RuleExample {
  pl: string;
  translation: string;
}

export interface RulePoint {
  text: string;
  example: RuleExample;
}

export interface SignalWord {
  word: string;
  kind: "verb" | "preposition";
  meaning: string;
  example: RuleExample;
  contrast: RulePoint | null;
}

export interface EndingRow {
  who: string;
  base: string;
  form: string;
  note: string;
}

export interface Rule {
  name: string;
  title: string;
  idea: RulePoint;
  when: RulePoint[];
  signals: SignalWord[];
  singular: EndingRow[];
  plural: EndingRow[];
  traps: RulePoint[];
}

export interface AttemptResult {
  verdict: "correct" | "missing_marks" | "wrong";
  accepted: string;
  solution: string;
  reason: string;
  returns_in_days: number | null;
}

async function request<Result>(path: string, method = "GET", body?: unknown): Promise<Result> {
  const response = await fetch(`/api${path}`, {
    method,
    ...(body === undefined
      ? {}
      : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`);
  return response.json() as Promise<Result>;
}

export const api = {
  me: () => request<Me>("/me"),
  setLanguage: (language: Language) =>
    request<Me>("/me", "PATCH", { base_language: language, ui_language: null }),
  skills: () => request<Topic[]>("/skills"),
  skill: (code: string) => request<Skill>(`/skills/${encodeURIComponent(code)}`),
  rule: (code: string) => request<Rule>(`/skills/${encodeURIComponent(code)}/rule`),
  answer: (id: string, answer: string) =>
    request<AttemptResult>(`/exercises/${encodeURIComponent(id)}/attempts`, "POST", { answer }),
};
