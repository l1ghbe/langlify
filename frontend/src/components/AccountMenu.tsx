import { type FocusEvent, useEffect, useId, useRef, useState } from "react";
import type { Flag as FlagData } from "../api/client";
import { useI18n } from "../i18n";
import { LEARN, Link, PROFILE, SETTINGS } from "../router";
import { Flag } from "./Flag";

export const Avatar = ({ name }: { name: string }) => (
  <span className="avatar" aria-hidden="true">
    {[...name.trim()][0]?.toLocaleUpperCase()}
  </span>
);

interface Props {
  name: string;
  /** The language that is learned now. A new user has none. */
  learned?: { title: string; flag: FlagData } | undefined;
  onSignOut: () => void;
}

/** The user in the header. A button that opens a short list of links. */
export function AccountMenu({ name, learned, onSignOut }: Props) {
  const { t } = useI18n();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeWithKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeWithKey);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeWithKey);
    };
  }, [isOpen]);

  const closeWhenLeft = (event: FocusEvent) => {
    if (event.relatedTarget && !root.current?.contains(event.relatedTarget)) close();
  };

  return (
    <div className="select account" ref={root} onBlur={closeWhenLeft}>
      <button
        ref={button}
        type="button"
        className="select-button"
        aria-expanded={isOpen}
        aria-controls={id}
        aria-label={t("accountOf", { name })}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Avatar name={name} />
        <span className="account-name">{name}</span>
        <svg className="chevron" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
          <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
      <ul id={id} className={isOpen ? "select-list select-list-open" : "select-list"}>
        {learned && (
          <li onClick={close}>
            <Link className="option option-learn" href={LEARN}>
              <span>{t("learning")}</span>
              <b>{learned.title}</b>
              <Flag flag={learned.flag} />
            </Link>
          </li>
        )}
        <li onClick={close}>
          <Link className="option" href={PROFILE}>
            {t("profile")}
          </Link>
        </li>
        <li onClick={close}>
          <Link className="option" href={SETTINGS}>
            {t("settings")}
          </Link>
        </li>
        <li>
          <button type="button" className="option" onClick={onSignOut}>
            {t("signOut")}
          </button>
        </li>
      </ul>
    </div>
  );
}
