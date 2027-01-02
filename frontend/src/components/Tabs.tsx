import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { Link } from "../router";

const ICONS = {
  way: "M8.5 19H16a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  topics: "M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 19a2 2 0 0 1 2-2h13",
  stories: "M5 5h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  exam: "M12 5 2 10l10 5 10-5-10-5ZM6 12.5V17c3 2.5 9 2.5 12 0v-4.5M22 10v5",
} as const;

export interface Tab {
  href: string;
  title: string;
  /** Only in the bar of a phone. */
  icon?: keyof typeof ICONS;
}

interface Props {
  tabs: Tab[];
  current: string;
  /** On a phone: four links under the thumb instead of a row for every section. */
  isBar?: boolean;
}

/** Links to the main screens. One block slides to the open one. */
export function Tabs({ tabs, current, isBar = false }: Props) {
  const { t } = useI18n();
  const row = useRef<HTMLElement>(null);
  const [block, setBlock] = useState<{ x: number; y: number; width: number } | null>(null);
  const titles = tabs.map((tab) => tab.title).join();

  useLayoutEffect(() => {
    const nav = row.current;
    if (!nav) return;
    const measure = () => {
      const open = nav.querySelector<HTMLElement>("[aria-current]");
      setBlock(open && { x: open.offsetLeft, y: open.offsetTop, width: open.offsetWidth });
    };
    measure();
    // The width changes with the window, and once more when the font has loaded.
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    // The row as well: its padding moves the tabs without changing their size.
    observer.observe(nav);
    for (const tab of nav.querySelectorAll("a")) observer.observe(tab);
    return () => observer.disconnect();
  }, [current, titles]);

  return (
    <nav className={isBar ? "tabs bar" : "tabs"} ref={row} aria-label={t("sections")}>
      {block && (
        <span
          className="tab-block"
          aria-hidden="true"
          style={{ "--x": `${block.x}px`, "--y": `${block.y}px`, "--width": block.width } as CSSProperties}
        />
      )}
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          className="tab"
          href={tab.href}
          aria-current={tab.href === current ? "page" : undefined}
        >
          {isBar && tab.icon && (
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
              <path d={ICONS[tab.icon]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
          {tab.title}
        </Link>
      ))}
    </nav>
  );
}
