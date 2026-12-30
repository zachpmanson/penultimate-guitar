// Conservative subset of the viewer’s chord vocabulary. Only match whole symbols.
const SUFFIXES = new Set(
  "m 5 6 7 9 11 13 maj7 maj9 maj11 maj13 m6 m7 m9 m11 m7b5 dim dim7 aug aug7 sus sus2 sus4 7sus4 add9 madd9 7b5 7b9 7#9".split(
    " "
  )
);

function isChord(symbol: string) {
  const match = symbol.match(/^[A-H][#b]?([^/]*)(?:\/[A-H][#b]?)?$/);
  return match !== null && (!match[1] || SUFFIXES.has(match[1]));
}

function annotateLine(line: string) {
  const symbols = line.match(/[^\s|]+/g);
  if (!symbols || symbols.length < 2 || !symbols.every(isChord)) return line;

  // Standard tuning is a list of strings, not six chords.
  if (/^(EADGBE|EBGDAE)$/.test(symbols.join(""))) return line;
  return line.replace(/[^\s|]+/g, "[ch]$&[/ch]");
}

export function annotateChordLines(tab: string) {
  // Fences can share a line with the first or last chord. Keep them for wrapping.
  return tab
    .split(/(\[\/?tab\]|\r?\n)/)
    .map(annotateLine)
    .join("");
}

export function wrapTab(
  tab: string,
  width: number,
  measure: (text: string, chord: boolean) => number = (s) => s.length
) {
  return tab.replace(/\[tab\]([\s\S]+?)\[\/tab\]/g, (_, block: string) => {
    if (!Number.isFinite(width) || width <= 0) return block;

    // Index rows by source column. Chords occupy one indivisible run, even
    // when the displayed label changes width after transposition.
    const insideChord = new Set<number>();
    const rows = block.split(/\r?\n/).map((line) => {
      const cells: { text: string; size: number }[] = [];
      for (const [text, chord] of line.matchAll(/\[ch\](.+?)\[\/ch\]|./gu)) {
        cells.push({ text, size: measure(chord ?? text, !!chord) });
        for (let i = 1; i < (chord?.length ?? 1); i++) {
          insideChord.add(cells.length);
          cells.push({ text: "", size: 0 });
        }
      }
      return cells;
    });

    const sections: string[] = [];
    const tabStop = 8 * measure(" ", false);
    const length = rows.reduce((max, row) => Math.max(max, row.length), 0);
    if (!length) return block;
    for (let start = 0; start < length; ) {
      // Take the widest slice that fits every row, moving the common break
      // back if it would split a chord in a different row.
      let end = length;
      for (const row of rows) {
        let used = 0;
        for (let i = start; i < end && i < row.length; i++) {
          const cell = row[i];
          used += cell.text === "\t" ? tabStop - (used % tabStop) : cell.size;
          if (used > width) {
            end = i;
            break;
          }
        }
      }
      while (end > start && insideChord.has(end)) end--;
      // A single symbol may exceed a very narrow viewport. Always advance.
      if (end === start) {
        end++;
        while (insideChord.has(end)) end++;
      }
      const lines = [];
      for (const row of rows) {
        if (start > 0 && row.length <= start) continue;
        lines.push(
          row
            .slice(start, end)
            .map((cell) => cell.text)
            .join("")
        );
      }
      sections.push(lines.join("\n"));
      start = end;
    }
    return sections.join("\n\n");
  });
}
