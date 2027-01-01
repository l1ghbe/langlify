import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { api } from "../api/client";
import { createTranslator, I18nContext } from "../i18n";
import { Report } from "./Report";

test("a mistake in the content is described and sent once", async () => {
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  const report = vi.spyOn(api, "report").mockResolvedValue(undefined);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nContext value={createTranslator("ru")}>
        <Report exerciseId="pl-acc-001" />
      </I18nContext>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Сообщить об ошибке" }));
  const send = screen.getByRole<HTMLButtonElement>("button", { name: "Отправить" });
  expect(send.disabled).toBe(true);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: " Опечатка " } });
  fireEvent.click(send);
  expect(await screen.findByText("Спасибо, записали.")).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole("status"));
  expect(report).toHaveBeenCalledExactlyOnceWith("pl-acc-001", "Опечатка");
});
