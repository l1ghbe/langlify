import type { Example as ExampleData } from "../api/client";
import { MarkedText } from "./MarkedText";

/** Keeps "-ę" on one line: an invisible joiner after the hyphen forbids the break. */
export const keepEndings = (text: string) => text.replace(/(?<!\p{L})-(?=\p{L})/gu, "-\u2060");

export function Example({ example }: { example: ExampleData }) {
  return (
    <p className="example">
      <span className="example-text">
        <MarkedText text={example.text} />
      </span>
      <span className="example-translation">{example.translation}</span>
    </p>
  );
}
