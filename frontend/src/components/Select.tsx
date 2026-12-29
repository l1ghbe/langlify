import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

export interface SelectOption<Value extends string> {
  value: Value;
  name: string;
  lang?: string;
}

interface Props<Value extends string> {
  label: string;
  value: Value;
  options: SelectOption<Value>[];
  onChange: (value: Value) => void;
}

/**
 * A select in the style of the app. Focus stays on the button; the highlighted option is told to
 * screen readers with aria-activedescendant ("select-only combobox" in the ARIA guide).
 */
export function Select<Value extends string>({ label, value, options, onChange }: Props<Value>) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const selected = Math.max(0, options.findIndex((option) => option.value === value));
  const [active, setActive] = useState(selected);
  const last = options.length - 1;

  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [isOpen]);

  const open = (index: number) => {
    setActive(index);
    setIsOpen(true);
  };

  const choose = (index: number) => {
    setIsOpen(false);
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
  };

  /** The next option that starts with the letter, going round from the current one. */
  const findByLetter = (letter: string) => {
    const from = isOpen ? active : selected;
    const order = options.map((_, step) => (from + 1 + step) % options.length);
    return order.find((index) =>
      options[index]?.name.toLocaleLowerCase().startsWith(letter.toLocaleLowerCase()),
    );
  };

  /** Where a key moves the highlight. The first arrow only opens the list, as in a native select. */
  const targetOf = (key: string) => {
    switch (key) {
      case "ArrowDown":
        return isOpen ? Math.min(active + 1, last) : selected;
      case "ArrowUp":
        return isOpen ? Math.max(active - 1, 0) : selected;
      case "Home":
        return 0;
      case "End":
        return last;
      default:
        return key.length === 1 ? findByLetter(key) : undefined;
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    if (key === "Tab") {
      setIsOpen(false);
      return;
    }
    if (key === "Escape") {
      if (isOpen) event.preventDefault();
      setIsOpen(false);
      return;
    }
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (isOpen) choose(active);
      else open(selected);
      return;
    }
    const target = targetOf(key);
    if (target === undefined) return;
    event.preventDefault();
    open(target);
  };

  return (
    <div className="select" ref={root}>
      <button
        ref={button}
        type="button"
        role="combobox"
        className="select-button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        aria-activedescendant={isOpen ? `${id}-${active}` : undefined}
        onKeyDown={onKeyDown}
        onBlur={() => setIsOpen(false)}
        onClick={() => {
          button.current?.focus(); // Safari does not focus a clicked button.
          if (isOpen) setIsOpen(false);
          else open(selected);
        }}
      >
        <span key={value} className="swap" lang={options[selected]?.lang}>
          {options[selected]?.name}
        </span>
        <svg className="chevron" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
          <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        className={isOpen ? "select-list select-list-open" : "select-list"}
      >
        {options.map((option, index) => (
          <li
            key={option.value}
            id={`${id}-${index}`}
            role="option"
            lang={option.lang}
            aria-selected={index === selected}
            className={index === active ? "option option-active" : "option"}
            onPointerMove={() => setActive(index)}
            onMouseDown={(event) => event.preventDefault()} // Keeps focus on the button.
            onClick={() => choose(index)}
          >
            {option.name}
            {index === selected && (
              <svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true">
                <path d="M1.5 6.5 5.5 10.5 14.5 1.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
              </svg>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
