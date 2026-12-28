import { useLayoutEffect, useRef, useState } from "react";
import type { Spoken } from "../greetings";

type Props = {
  label: string;
  languages: Spoken[];
  current: string;
  onChange: (index: number) => void;
  /** The pointer or the keyboard is on the row: nothing should change by itself. */
  onHold: (isHeld: boolean) => void;
};

/** The languages as buttons. A pink plate lies under the chosen one and slides to the next. */
export function LanguageRow({ label, languages, current, onChange, onHold }: Props) {
  const row = useRef<HTMLUListElement>(null);
  const [plate, setPlate] = useState<{ left: number; top: number; width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const place = () => {
      const item = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.parentElement;
      if (item)
        setPlate({ left: item.offsetLeft, top: item.offsetTop, width: item.offsetWidth, height: item.offsetHeight });
    };
    place();
    const observer = "ResizeObserver" in window ? new ResizeObserver(place) : null;
    observer?.observe(row.current!);
    // The names become wider when the font has come.
    void document.fonts?.ready.then(place);
    return () => observer?.disconnect();
  }, [current, languages]);

  return (
    <ul
      ref={row}
      className="auth-languages"
      aria-label={label}
      onPointerEnter={({ pointerType }) => pointerType === "mouse" && onHold(true)}
      onPointerLeave={() => onHold(false)}
      onFocus={({ target }) => target.matches(":focus-visible") && onHold(true)}
      onBlur={() => onHold(false)}
    >
      {plate && (
        <li
          className="auth-plate"
          aria-hidden="true"
          style={{
            width: plate.width,
            height: plate.height,
            transform: `translate(${plate.left}px, ${plate.top}px)`,
          }}
        />
      )}
      {languages.map((one, index) => (
        <li key={one.code}>
          <button type="button" lang={one.code} aria-pressed={one.code === current} onClick={() => onChange(index)}>
            {one.name}
          </button>
        </li>
      ))}
    </ul>
  );
}
