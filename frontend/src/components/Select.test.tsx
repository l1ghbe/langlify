import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Select } from "./Select";

afterEach(cleanup);

const options = [
  { value: "ru", name: "Русский" },
  { value: "en", name: "English" },
  { value: "uk", name: "Українська" },
];

function setup() {
  const onChange = vi.fn();
  render(<Select label="Язык" value="ru" options={options} onChange={onChange} />);
  const button = screen.getByRole("combobox", { name: "Язык" });
  const highlighted = () =>
    document.getElementById(button.getAttribute("aria-activedescendant") ?? "")?.textContent;
  const isOpen = () => button.getAttribute("aria-expanded") === "true";
  return { onChange, button, highlighted, isOpen };
}

test("works with the keyboard like a native select", async () => {
  const { onChange, highlighted, isOpen } = setup();
  await userEvent.tab();

  await userEvent.keyboard("{ArrowDown}");
  expect(highlighted()).toBe("Русский");
  await userEvent.keyboard("{End}");
  expect(highlighted()).toBe("Українська");
  await userEvent.keyboard("{Home}{ArrowDown}");
  expect(highlighted()).toBe("English");
  await userEvent.keyboard("у");
  expect(highlighted()).toBe("Українська");

  await userEvent.keyboard("{Escape}");
  expect(isOpen()).toBe(false);
  expect(onChange).not.toHaveBeenCalled();

  await userEvent.keyboard("e{Enter}");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("en");
  expect(isOpen()).toBe(false);
});

test("works with a pointer and closes on a click outside", async () => {
  const { onChange, button, isOpen } = setup();
  await userEvent.click(button);
  expect(isOpen()).toBe(true);
  await userEvent.click(document.body);
  expect(isOpen()).toBe(false);

  await userEvent.click(button);
  await userEvent.click(screen.getByRole("option", { name: "English" }));
  expect(onChange).toHaveBeenCalledExactlyOnceWith("en");
  expect(document.activeElement).toBe(button);
});

test("choosing the same option changes nothing", async () => {
  const { onChange, button } = setup();
  await userEvent.click(button);
  await userEvent.click(screen.getByRole("option", { name: "Русский" }));
  expect(onChange).not.toHaveBeenCalled();
});
