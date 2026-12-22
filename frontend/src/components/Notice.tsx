import type { ReactNode } from "react";

interface Props {
  title?: string;
  text: string;
  action?: string;
  onAction?: () => void;
  children?: ReactNode;
}

export function Notice({ title, text, action, onAction, children }: Props) {
  return (
    <section className="notice" aria-live="polite">
      {title && <h1>{title}</h1>}
      <p>{text}</p>
      {(action || children) && (
        <div className="notice-actions">
          {action && (
            <button type="button" className="primary" onClick={onAction}>
              {action}
            </button>
          )}
          {children}
        </div>
      )}
    </section>
  );
}
