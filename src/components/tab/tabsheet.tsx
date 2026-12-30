import useFormattedTab from "@/hooks/useFormattedTab";
import reactStringReplace from "react-string-replace";

export default function TabSheet({
  plainTab,
  fontSize,
  transposition,
}: {
  plainTab: string;
  fontSize: number;
  transposition: number;
}) {
  const { pre, formattedTab, chordElements, cycleInversion } = useFormattedTab(plainTab, transposition, fontSize);
  return (
    <div className="w-full overflow-x-auto">
      <pre ref={pre} className="mx-auto w-fit max-w-full whitespace-pre-wrap" style={{ fontSize: `${fontSize}px` }}>
        {reactStringReplace(formattedTab, /\[ch\](.+?)\[\/ch\]/gm, (chord, i) => (
          <span key={i} onClick={() => cycleInversion(chord)}>
            {chordElements.get(chord)}
          </span>
        ))}
      </pre>
    </div>
  );
}
