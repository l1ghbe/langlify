import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";
import { Link } from "../router";

export interface Tab {
  href: string;
  title: string;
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
          {tab.title}
        </Link>
      ))}
    </nav>
  );
}
