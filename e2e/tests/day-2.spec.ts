import { expect, test } from "@playwright/test";
import { ANNA } from "./account";

// The same database after a restart, with the clock one day ahead.
test.use({ viewport: { width: 1280, height: 800 } });

test("the mistake comes back, in any language", async ({ page }) => {
  await page.goto("/");
  // Another device: no cookies here, so the form expects somebody new.
  await page.getByRole("button", { name: "Войти" }).click();
  await page.getByLabel("Почта").fill(ANNA.email);
  await page.getByLabel("Пароль", { exact: true }).fill(ANNA.password);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByRole("heading", { name: "Повторить 1 фразу" })).toBeVisible();

  await page.getByRole("button", { name: `Аккаунт: ${ANNA.name}` }).click();
  await page.getByRole("link", { name: "Настройки" }).click();
  await page.getByRole("combobox", { name: "Язык объяснений" }).click();
  await page.getByRole("option", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.getByRole("combobox", { name: "Language of explanations" }).click();
  await page.getByRole("option", { name: "Русский" }).click();
  await page.getByRole("link", { name: "Langlify" }).click();

  await page.getByRole("link", { name: "Начать повторение" }).click();
  await page.getByRole("button", { name: "ę", exact: true }).click();
  await expect(page.getByText("Вернётся через 7 дней")).toBeVisible();
  await page.getByRole("button", { name: "Закончить" }).click();
  await expect(page.getByText("Повторение закончено", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "На главный экран" }).click();
  await expect(page.getByText("Осталось 13 фраз")).toBeVisible();

  await page.getByRole("button", { name: `Аккаунт: ${ANNA.name}` }).click();
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
  await page.goto("/pl/cases");
  await expect(page.getByRole("heading", { name: "С возвращением" })).toBeVisible();
});
