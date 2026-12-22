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

export interface Skill {
  code: string;
  level: string;
  title: string;
  exercises: Exercise[];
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
  skill: (code: string) => request<Skill>(`/skills/${encodeURIComponent(code)}`),
  answer: (id: string, answer: string) =>
    request<AttemptResult>(`/exercises/${encodeURIComponent(id)}/attempts`, "POST", { answer }),
};
