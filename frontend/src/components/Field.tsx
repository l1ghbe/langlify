import { type InputHTMLAttributes, useId, useState } from "react";
import { useI18n } from "../i18n";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> & {
  label: string;
  hint?: string;
  /** Shown instead of the hint. */
  error?: string | null;
  onChange: (value: string) => void;
};

/** An input with its label, and a message that a screen reader connects with it. */
export function Field({ label, hint, error, onChange, type = "text", ...input }: Props) {
  const { t } = useI18n();
  const id = useId();
  const [isShown, setIsShown] = useState(false);
  const isPassword = type === "password";
  const message = error ?? hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-row">
        <input
          {...input}
          id={id}
          type={isPassword && isShown ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? `${id}-message` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {isPassword && (
          <button
            type="button"
            className="field-show"
            aria-pressed={isShown}
            aria-label={t("showPassword")}
            onClick={() => setIsShown(!isShown)}
          >
            {t(isShown ? "hide" : "show")}
          </button>
        )}
      </div>
      {message && (
        <p id={`${id}-message`} className={error ? "field-error" : "field-hint"}>
          {message}
        </p>
      )}
    </div>
  );
}
