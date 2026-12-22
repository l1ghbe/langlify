interface Props {
  title?: string;
  text: string;
  action?: string;
  onAction?: () => void;
}

export function Notice({ title, text, action, onAction }: Props) {
  return (
    <section className="notice" aria-live="polite">
      {title && <h1>{title}</h1>}
      <p>{text}</p>
      {action && (
        <button type="button" className="primary" onClick={onAction}>
          {action}
        </button>
      )}
    </section>
  );
}
