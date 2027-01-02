import { expect, test } from "@playwright/test";
import { ANNA } from "./account";

// A new database: nobody has opened this app yet.
test.use({ viewport: { width: 390, height: 844 } });

test("from the first question to a mistake", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Создай аккаунт" })).toBeVisible();
  await page.getByLabel("Имя").fill(ANNA.name);
  await page.getByLabel("Почта").fill(ANNA.email);
  await page.getByLabel("Пароль", { exact: true }).fill(ANNA.password);
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  // The next screen has come.
  await expect(page.getByLabel("Имя")).toBeHidden();

  await page.getByRole("button", { name: /Польский/ }).click();
  await expect(page.getByRole("heading", { name: "С чего начнём?" })).toBeVisible();
  await page.getByRole("button", { name: "Знаю несколько слов" }).click();
  // One thing to do, and nothing that was started yet.
  await expect(page.getByRole("link", { name: "Начать", exact: true })).toBeVisible();

  // The bar of a phone.
  await page.getByRole("link", { name: "Темы", exact: true }).click();
  await page.getByRole("link", { name: /^Падежи/ }).click();
  await page.getByRole("link", { name: /^biernik/ }).click();
  // The first visit starts with the rule.
  await page.getByRole("link", { name: "К фразам" }).click();
  await page.getByRole("button", { name: "a", exact: true }).click();
  await expect(page.getByText("Повторим в конце занятия и завтра")).toBeVisible();

  await page.getByRole("button", { name: "Правило" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Закрыть" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  // One step from an exercise to the home screen.
  await page.getByRole("link", { name: "Закрыть" }).click();
  // It comes back tomorrow, not today.
  await expect(page.getByRole("link", { name: "Продолжить, ещё 13" })).toBeVisible();
});
