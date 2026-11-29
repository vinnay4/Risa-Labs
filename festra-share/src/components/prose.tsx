export function Prose({ text }: { text: string }) {
  const blocks = text.split(/\n\n+/);
  return (
    <div className="space-y-3 text-[13.5px] leading-6 text-ink">
      {blocks.map((block, index) => (
        <p key={index}>
          {block.split("\n").map((line, lineIndex) => (
            <span key={lineIndex}>
              {lineIndex > 0 && <br />}
              {line.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) =>
                part.startsWith("**") && part.endsWith("**") ? <strong key={partIndex} className="font-semibold">{part.slice(2, -2)}</strong> : <span key={partIndex}>{part}</span>,
              )}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
