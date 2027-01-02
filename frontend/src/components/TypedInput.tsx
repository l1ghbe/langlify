import { type InputHTMLAttributes, type RefObject, useLayoutEffect, useRef } from "react";
import { useI18n } from "../i18n";
import { useLetters, useTargetLanguage } from "../targetLanguage";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: string;
  onChange: (value: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
};

/**
 * An answer in the language that is learned. The keyboard does not correct it, and the letters
 * that a usual keyboard does not have are under the field.
 */
export function TypedInput({ value, onChange, inputRef, disabled, ...input }: Props) {
  const { t } = useI18n();
  const language = useTargetLanguage();
  const letters = useLetters();
  const own = useRef<HTMLInputElement>(null);
  const field = inputRef ?? own;
  // Where the cursor goes after a letter was added in the middle.
  const cursor = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (cursor.current === null) return;
    field.current?.setSelectionRange(cursor.current, cursor.current);
    cursor.current = null;
  }, [value, field]);

  const add = (letter: string) => {
    const from = field.current?.selectionStart ?? value.length;
    const to = field.current?.selectionEnd ?? value.length;
    const next = value.slice(0, from) + letter + value.slice(to);
    if (input.maxLength !== undefined && next.length > input.maxLength) return;
    cursor.current = from + letter.length;
    field.current?.focus();
    onChange(next);
  };

  return (
    <>
      <input
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        {...input}
        ref={field}
        lang={language}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {letters && !disabled && (
        <div
          className={letters.length > 10 ? "letters is-long" : "letters"}
          role="group"
          aria-label={t("letters")}
          lang={language}
        >
          {[...letters].map((letter) => (
            <button
              key={letter}
              type="button"
              // The field keeps the focus, and a phone keeps its keyboard open.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => add(letter)}
            >
              {letter}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
