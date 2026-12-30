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

export function wrapTab(tab: string, lineCutoff: number) {
  const width = Math.max(1, lineCutoff);
  return tab.replace(/\[tab\]([\s\S]+?)\[\/tab\]/g, (_, block: string) => {
    const sections: string[][] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.length <= width) {
        (sections[0] ??= []).push(line);
        continue;
      }
      const chunks = [""];
      let column = 0;
      // Keep each chord intact, even across a cutoff. Only its label occupies columns.
      for (const [token, chord] of line.matchAll(/\[ch\](.+?)\[\/ch\]|./g)) {
        const index = Math.floor(column / width);
        chunks[index] ??= " ".repeat(column % width);
        chunks[index] += token;
        column += (chord ?? token).length;
      }
      chunks.forEach((chunk, index) => (sections[index] ??= []).push(chunk));
    }
    return sections.map((lines) => lines.join("\n")).join("\n\n");
  });
}
