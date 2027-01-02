import type { CSSProperties } from "react";
import type { Example } from "../api/client";
import { useI18n } from "../i18n";
import { Link } from "../router";
import { MarkedText } from "./MarkedText";

/** The phrase in large letters. A long one is smaller, and the longest word always fits. */
export function PhraseTitle({ example }: { example: Example }) {
  // A full stop after a title only takes space. A question stays a question.
  const text = example.text.replace(/\.$/, "");
  const plain = text.replace(/[[\]]/g, "");
  const longest = Math.max(...plain.split(" ").map((word) => word.length));
  const size = plain.length <= 14 ? "short" : plain.length <= 26 ? "middle" : "long";
  return (
    <h1 className="top-phrase" data-size={size} style={{ "--letters": longest } as CSSProperties}>
      <MarkedText text={text} />
    </h1>
  );
}

/** An arrow and not a word: the name of the screen stands next to it. */
export function PhoneBack({ href, title, isCross = false }: { href: string; title: string; isCross?: boolean }) {
  const { t } = useI18n();
  return (
    <Link className="top-button" href={href} aria-label={isCross ? t("close") : title}>
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
        <path
          d={isCross ? "M6 6l12 12M18 6 6 18" : "M15 5l-7 7 7 7"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Link>
  );
}
