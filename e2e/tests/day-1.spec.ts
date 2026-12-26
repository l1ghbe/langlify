import { expect, test } from "@playwright/test";
import { ANNA } from "./account";

// A new database: nobody has opened this app yet.
test.use({ viewport: { width: 390, height: 844 } });

test("from the first question to a mistake", async ({ page }) => {
  await page.goto("/");
  // A new visitor can try a word first. Nothing is asked and nothing is sent.
  await page.getByRole("button", { name: "школа", exact: true }).click();
  await expect(page.getByText("Верно, это школа!")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Начнём?" })).toBeVisible();
  await page.getByLabel("Имя").fill(ANNA.name);
  await page.getByLabel("Почта").fill(ANNA.email);
  await page.getByLabel("Пароль", { exact: true }).fill(ANNA.password);
  await page.getByRole("button", { name: "Создать аккаунт" }).click();

  await page.getByRole("button", { name: /Польский/ }).click();
  await expect(page.getByRole("heading", { name: "С чего начнём?" })).toBeVisible();
  await page.getByRole("button", { name: "Знаю несколько слов" }).click();
  await expect(page.getByText("Сначала короткое объяснение, потом фразы.")).toBeVisible();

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

  await page.getByRole("link", { name: "Langlify" }).click();
  // It comes back tomorrow, not today.
  await expect(page.getByText("Осталось 13 фраз")).toBeVisible();
});
