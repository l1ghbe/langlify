import { expect, test } from "@playwright/test";

// The same database after a restart, with the clock one day ahead.
test.use({ viewport: { width: 1280, height: 800 } });

test("the mistake comes back, in any language", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("1 ошибку пора повторить.")).toBeVisible();

  const language = page.getByRole("banner").getByRole("combobox");
  await language.click();
  await page.getByRole("option", { name: "English" }).click();
  await expect(page.getByRole("link", { name: "Cases", exact: true })).toBeVisible();
  await language.click();
  await page.getByRole("option", { name: "Русский" }).click();

  await page.getByRole("link", { name: "Повторить ошибки" }).click();
  await page.getByRole("button", { name: "ę", exact: true }).click();
  await expect(page.getByText("Вернётся через 7 дней")).toBeVisible();
  await page.getByRole("button", { name: "Закончить" }).click();
  await expect(page.getByText("Ошибки повторены. Каждая вернётся в свой день.")).toBeVisible();

  await page.getByRole("link", { name: "На главный экран" }).click();
  await expect(page.getByText("Повторять пока нечего. Можно идти дальше.")).toBeVisible();
});
