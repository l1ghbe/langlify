import { Link } from "../router";

/** The way up from a screen without tabs. It looks and stands the same everywhere. */
export function BackLink({ href, title }: { href: string; title: string }) {
  return (
    <Link className="back" href={href}>
      ← {title}
    </Link>
  );
}
