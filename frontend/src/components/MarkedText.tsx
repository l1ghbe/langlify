import { useTargetLanguage } from "../targetLanguage";

/** A text with the part that changes on a solid block: "Piję kaw[ę]." An empty mark means that nothing is added. */
export function MarkedText({ text }: { text: string }) {
  const language = useTargetLanguage();
  // The brackets split the text into: plain, marked, plain, marked, plain.
  const parts = text.split(/\[([^\]]*)\]/);
  return (
    <span lang={language}>
      {parts.map((part, index) =>
        index % 2 && part ? (
          <span key={index} className="mark">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </span>
  );
}
