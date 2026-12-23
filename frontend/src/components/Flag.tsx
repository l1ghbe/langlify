import type { Flag as FlagData } from "../api/client";

/** Always next to the name of the language, so it says nothing to a screen reader. */
export function Flag({ flag, className = "flag" }: { flag: FlagData; className?: string }) {
  return (
    <span className={className} data-direction={flag.direction} aria-hidden="true">
      {flag.bands.map(({ color, size }, index) => (
        // Two bands can have the same colour, and their order never changes.
        <span key={`${index}-${color}`} style={{ background: color, flexGrow: size }} />
      ))}
    </span>
  );
}
