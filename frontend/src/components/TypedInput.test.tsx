import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { LettersContext } from "../targetLanguage";
import { TypedInput } from "./TypedInput";

afterEach(cleanup);

function Example({ letters }: { letters: string }) {
  const [value, setValue] = useState("");
  return (
    <LettersContext value={letters}>
      <TypedInput aria-label="answer" maxLength={6} value={value} onChange={setValue} />
    </LettersContext>
  );
}

test("a letter goes where the cursor is, and the cursor stays after it", async () => {
  render(<Example letters="ąłę" />);
  const input = screen.getByLabelText<HTMLInputElement>("answer");
  await userEvent.type(input, "mao");
  input.setSelectionRange(2, 2);
  fireEvent.click(screen.getByRole("button", { name: "ł" }));
  expect(input.value).toBe("mało");
  expect(document.activeElement).toBe(input);
  expect(input.selectionStart).toBe(3);

  // A selected part is replaced, and the limit of the field works here as well.
  input.setSelectionRange(0, 4);
  for (let count = 0; count < 9; count += 1) fireEvent.click(screen.getByRole("button", { name: "ę" }));
  expect(input.value).toBe("ęęęęęę");
});

test("a language without special letters has no extra buttons", () => {
  render(<Example letters="" />);
  expect(screen.queryByRole("button")).toBeNull();
});
