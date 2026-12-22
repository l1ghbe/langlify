/** Polish text with the ending on a solid block: "Piję kaw[ę]." An empty mark means no ending. */
export function MarkedText({ text }: { text: string }) {
  // The brackets split the text into: plain, ending, plain, ending, plain.
  const parts = text.split(/\[([^\]]*)\]/);
  return (
    <span lang="pl">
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
