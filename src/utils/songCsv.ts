export type SongQuery = { title: string; artist: string };

// One or two columns, with optional headers. Quoted fields may contain commas,
// escaped double quotes, or line breaks. Don't silently discard extra columns.
export function parseSongCsv(text: string): SongQuery[] {
  const songs = new Map<string, SongQuery>();
  const field = /(?:[ \t]*"((?:[^"]|"")*)"[ \t]*|([^",\n]*))(,|\n)/y;
  const csv = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  let hasHeader = false;
  let artistFirst = false;
  let row = 0;
  while (field.lastIndex < csv.length) {
    row++;
    const values: string[] = [];
    while (true) {
      const match = field.exec(csv);
      if (!match || values.length === 2)
        throw new Error(`Row ${row}: expected title,artist. Quote fields containing commas.`);
      values.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
      if (match[3] === "\n") break;
    }
    if (values.length === 1 && !values[0]) continue;
    if (!hasHeader && !songs.size) {
      const [first, second] = values.map((value) => value.toLowerCase());
      const titles = ["song", "title"];
      artistFirst = first === "artist" && titles.includes(second);
      if (artistFirst || (titles.includes(first) && (!second || second === "artist"))) {
        hasHeader = true;
        continue;
      }
    }
    const title = values[artistFirst ? 1 : 0];
    const artist = values[artistFirst ? 0 : 1] ?? "";
    if (!title) throw new Error(`Row ${row}: missing title.`);
    if (title.length + artist.length > 300) throw new Error(`Row ${row}: title and artist are too long.`);
    const key = JSON.stringify([title, artist]).toLowerCase();
    if (!songs.has(key)) songs.set(key, { title, artist });
    if (songs.size > 500) throw new Error("Choose a CSV with up to 500 songs.");
  }
  if (!songs.size) throw new Error("No songs found. Add a title on each row.");
  return [...songs.values()];
}
