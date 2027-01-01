import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import type { HomeData, Me } from "../api/client";

const anna: Me = {
  product_name: "Langlify",
  base_language: "ru",
  ui_language: "ru",
  target_language: "pl",
  level: "A1",
  exam: null,
  exam_date: null,
  name: "Анна",
  email: "anna@example.com",
  has_password: true,
  created_at: "2026-12-22T10:00:00Z",
};
const home: HomeData = {
  language: "pl",
  letters: "",
  has_glossary: false,
  keys: { found: 0, total: 0 },
  hook: null,
  due: 0, due_now: 0, checkpoint: null,
  next_topic: null,
  levels: [{ code: "A1", title: "Первые фразы", about: "", start: "Знаю слова", stages: [], has_page: false }],
  exams: [],
  stories: [],
  sections: [],
};

type Answer = [status: number, body?: unknown];
/** Answers by "METHOD /path". Anything else means that nobody has signed in. */
let server: Record<string, Answer | (() => Answer)>;
let sent: { call: string; body: unknown }[];

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  window.scrollTo = vi.fn();
  localStorage.setItem("had-account", "yes");
  vi.spyOn(navigator, "language", "get").mockReturnValue("ru-RU");
  sent = [];
  server = {
    "GET /app": [200, { product_name: "Langlify", has_google: false }],
    "GET /home": [200, home],
    "GET /languages": [200, []],
  };
  vi.spyOn(window, "fetch").mockImplementation(async (url, init) => {
    const call = `${init?.method ?? "GET"} ${String(url).replace("/api", "")}`;
    sent.push({ call, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    // The week is an extra of the home screen. These tests are not about it.
    if (call.startsWith("GET /plan")) return new Response(JSON.stringify({ goal: 15, portion: 20, days: [] }));
    const answer = server[call] ?? [401, { detail: "signed_out" }];
    const [status, body] = typeof answer === "function" ? answer() : answer;
    return new Response(body === undefined ? null : JSON.stringify(body), { status });
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const open = (path = "/") => {
  window.history.replaceState(null, "", path);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <App />
    </QueryClientProvider>,
  );
};
const calls = () => sent.map((item) => item.call);

test("before signing in every address asks to sign in, and then opens", async () => {
  open("/settings");
  await screen.findByRole("heading", { name: "С возвращением" });
  expect(calls()).not.toContain("GET /home");

  await userEvent.click(screen.getByRole("button", { name: "Войти" }));
  expect(screen.getByText(/Проверь почту/)).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText("Почта"));

  server["POST /auth/sign-in"] = [401, { detail: "wrong_password" }];
  await userEvent.type(screen.getByLabelText("Почта"), "anna@example.com");
  await userEvent.type(screen.getByLabelText("Пароль"), "wrong one{Enter}");
  expect(await screen.findByText("Почта или пароль не подходят.")).toBeTruthy();

  server["POST /auth/sign-in"] = [200, anna];
  await userEvent.click(screen.getByRole("button", { name: "Войти" }));
  expect(await screen.findByRole("heading", { name: "Настройки" })).toBeTruthy();
});

test("the first screen greets by the first name in the chosen language", async () => {
  localStorage.clear();
  open();
  await userEvent.type(await screen.findByLabelText("Имя"), "Анна Мария");
  expect(screen.getByText("Cześć, Анна!")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Deutsch" }));
  expect(screen.getByText("Hallo, Анна!")).toBeTruthy();
  expect(sent.filter((item) => item.body)).toEqual([]);
});

test("a new language of the server appears on the first screen without new code", async () => {
  localStorage.clear();
  const item = (code: string, name: string, hello: string) => ({
    code, name, hello, title: { ru: name, en: name }, about: { ru: "", en: "" }, fact: { ru: "", en: "" },
    flag: { direction: "rows", bands: [{ color: "#fff", size: 1 }] },
  });
  server["GET /languages"] = [200, [item("pl", "polski", "Cześć!"), item("ja", "日本語", "こんにちは！")]];
  open();
  await userEvent.click(await screen.findByRole("button", { name: "日本語" }));
  expect(screen.getByText("こんにちは！")).toBeTruthy();
});

test("where the system asks for less motion, the greetings can be started and paused", async () => {
  localStorage.clear();
  document.documentElement.dataset.motion = "off";
  open();
  await userEvent.click(await screen.findByRole("button", { name: "Включить анимацию" }));
  expect(document.documentElement.dataset.motion).toBe("on");
  expect(screen.getByText("Hallo!")).toBeTruthy();
  await userEvent.click(await screen.findByRole("button", { name: "Остановить" }));
  expect(screen.getByRole("button", { name: "Включить анимацию" })).toBeTruthy();
  document.documentElement.dataset.motion = "off";
});

test("a wrong address is explained after the field is left, not while it is typed", async () => {
  localStorage.clear();
  open();
  await userEvent.type(await screen.findByLabelText("Почта"), "anna@");
  expect(screen.queryByText(/Проверь почту/)).toBeNull();
  await userEvent.tab();
  expect(screen.getByText(/Проверь почту/)).toBeTruthy();
});

test("a new account speaks the chosen language and starts at home", async () => {
  open("/settings");
  await userEvent.click(await screen.findByRole("combobox"));
  await userEvent.click(screen.getByRole("option", { name: "English" }));
  await userEvent.click(screen.getByRole("button", { name: "Create an account" }));
  await userEvent.type(screen.getByLabelText("Name"), "Anna");
  await userEvent.type(screen.getByLabelText("Email"), "anna@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "short{Enter}");
  expect(screen.getByText("At least 8 characters are needed.")).toBeTruthy();

  server["POST /auth/sign-up"] = [201, { ...anna, base_language: "en", ui_language: "en", level: null }];
  await userEvent.type(screen.getByLabelText("Password"), " but longer{Enter}");
  expect(await screen.findByRole("button", { name: /Знаю слова/ })).toBeTruthy();
  expect(window.location.pathname).toBe("/");
  expect(sent.find((item) => item.call === "POST /auth/sign-up")?.body).toEqual({
    name: "Anna",
    email: "anna@example.com",
    password: "short but longer",
    base_language: "en",
  });
});

test("an old access token is replaced once for all requests", async () => {
  let isFresh = false;
  const guarded = (body: unknown) => (): Answer => (isFresh ? [200, body] : [401]);
  server["GET /me"] = guarded(anna);
  server["GET /home"] = guarded(home);
  server["POST /auth/refresh"] = () => {
    isFresh = true;
    return [204];
  };
  open();
  expect(await screen.findByRole("heading", { name: "На сегодня всё" })).toBeTruthy();
  expect(calls().filter((call) => call === "POST /auth/refresh")).toHaveLength(1);
});

test("the menu leads to the profile and signs out", async () => {
  server["GET /me"] = [200, anna];
  server["POST /auth/sign-out"] = [204];
  open();
  const menu = await screen.findByRole("button", { name: "Аккаунт: Анна" });
  await userEvent.click(menu);
  await userEvent.keyboard("{Escape}");
  expect(menu.getAttribute("aria-expanded")).toBe("false");
  await userEvent.click(menu);
  await userEvent.click(screen.getByRole("link", { name: "Профиль" }));
  expect(await screen.findByText(/22 декабря 2026/)).toBeTruthy();
  expect(menu.getAttribute("aria-expanded")).toBe("false");

  await userEvent.click(menu);
  await userEvent.click(screen.getByRole("button", { name: "Выйти" }));
  expect(await screen.findByRole("heading", { name: "С возвращением" })).toBeTruthy();
  expect(window.location.pathname).toBe("/");
});

test("settings: the buttons follow the explanations until they have their own language", async () => {
  server["GET /me"] = [200, anna];
  server["PATCH /me"] = [200, { ...anna, ui_language: "en" }];
  open("/settings");
  // Both lists are in the page, and only styles hide the closed one.
  const choose = async (list: string) => {
    await userEvent.click(await screen.findByRole("combobox", { name: list }));
    const options = within(screen.getByRole("listbox", { name: list }));
    await userEvent.click(options.getByRole("option", { name: "English" }));
  };
  await choose("Язык кнопок");
  expect(await screen.findByRole("heading", { name: "Settings" })).toBeTruthy();
  await choose("Language of explanations");
  const changes = sent.filter((item) => item.call === "PATCH /me").map((item) => item.body);
  expect(changes).toEqual([{ ui_language: "en" }, { base_language: "en" }]);
});

test("deleting the account needs the password", async () => {
  server["GET /me"] = [200, anna];
  server["POST /auth/delete-account"] = [422, { detail: "wrong_password" }];
  open("/settings");
  await userEvent.click(await screen.findByRole("button", { name: "Удалить аккаунт" }));
  await userEvent.type(screen.getByLabelText("Пароль", { selector: "input" }), "wrong one{Enter}");
  expect(await screen.findByText("Пароль не подходит.")).toBeTruthy();
  server["POST /auth/delete-account"] = [204];
  await userEvent.click(screen.getByRole("button", { name: "Удалить навсегда" }));
  await waitFor(() => expect(screen.getByRole("heading", { name: "С возвращением" })).toBeTruthy());
});

const withGoogle: Answer = [200, { product_name: "Langlify", has_google: true }];

test("the Google button is shown only where it works, and returns to the wanted screen", async () => {
  open("/settings");
  await screen.findByRole("heading", { name: "С возвращением" });
  await waitFor(() => expect(calls()).toContain("GET /app"));
  expect(screen.queryByText("Продолжить с Google")).toBeNull();
  cleanup();

  server["GET /app"] = withGoogle;
  open("/settings");
  const button = await screen.findByRole("link", { name: "Продолжить с Google" });
  expect(button.getAttribute("href")).toBe("/api/auth/google?language=ru&to=%2Fsettings");
});

test("a failed sign-in with Google is explained once", async () => {
  server["GET /app"] = withGoogle;
  open("/?google=cancelled");
  expect((await screen.findByText(/Вход через Google отменён/)).getAttribute("role")).toBe("alert");
  expect(window.location.search).toBe("");
  await userEvent.click(screen.getByRole("button", { name: "Создать аккаунт" }));
  expect(screen.queryByText(/Вход через Google отменён/)).toBeNull();
});

test("an old account asks for its password once to join Google", async () => {
  server["GET /app"] = withGoogle;
  server["POST /auth/google/join"] = [401, { detail: "wrong_password" }];
  open("/?google=password");
  await screen.findByRole("heading", { name: "Аккаунт уже есть" });
  await userEvent.type(screen.getByLabelText("Пароль"), "a guess{Enter}");
  await waitFor(() =>
    expect(sent).toContainEqual({ call: "POST /auth/google/join", body: { password: "a guess" } }),
  );
  expect(screen.getByLabelText("Пароль").getAttribute("aria-invalid")).toBe("true");
  server["POST /auth/google/join"] = [200, anna];
  server["GET /me"] = [200, anna];
  await userEvent.type(screen.getByLabelText("Пароль"), "!{Enter}");
  await waitFor(() => expect(calls()).toContain("GET /home"));
});

test("an account without a password is deleted by typing its email", async () => {
  server["GET /me"] = [200, { ...anna, has_password: false }];
  server["POST /auth/delete-account"] = [204];
  open("/settings");
  await screen.findByText(/Ты входишь через Google/);
  expect(screen.queryByLabelText("Новый пароль")).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Удалить аккаунт" }));
  await userEvent.type(screen.getByLabelText(/напиши свою почту/), "anna@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Удалить навсегда" }));
  await waitFor(() =>
    expect(sent).toContainEqual({
      call: "POST /auth/delete-account",
      body: { email: "anna@example.com" },
    }),
  );
});
