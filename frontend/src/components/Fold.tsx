import type { ReactNode } from "react";
import { useIsPhone } from "../phone";

interface Props {
  title: string;
  /** How far it is, next to the title. */
  note?: string | null;
  isOpen: boolean;
  children: ReactNode;
}

/** A part of a long page. On a phone it opens on request, so that the page can be looked over. */
export function Fold({ title, note, isOpen, children }: Props) {
  const isPhone = useIsPhone();
  if (!isPhone)
    return (
      <section className="exam-group">
        <h3>{title}</h3>
        {note && <p className="level-progress">{note}</p>}
        {children}
      </section>
    );
  return (
    <details className="exam-group fold" open={isOpen}>
      <summary>
        <h3>{title}</h3>
        {note && <span>{note}</span>}
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      {children}
    </details>
  );
}
