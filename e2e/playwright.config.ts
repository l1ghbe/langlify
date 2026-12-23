import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  forbidOnly: true,
  timeout: 30_000,
  use: {
    baseURL: process.env.APP_URL ?? "http://localhost:8000",
    // The app on this computer is already there, so Chrome is not downloaded again.
    channel: process.env.CI ? undefined : "chrome",
    locale: "ru-RU",
    trace: "retain-on-failure",
  },
});
