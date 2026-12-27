import { ROUTES } from "@/constants";
import type { TabLinkDto } from "@/models/models";
import { parseSongCsv, SongQuery } from "@/utils/songCsv";
import { trpc } from "@/utils/trpc";
import { useEffect, useRef, useState } from "react";
import PlainButton from "./shared/plainbutton";

type Match = SongQuery & { tab?: TabLinkDto; selected: boolean; failed?: boolean };

export default function ImportCsv() {
  const [file, setFile] = useState<File>();
  const [folder, setFolder] = useState("");
  const [matches, setMatches] = useState<Match[]>([]);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");
  const stop = useRef(false);
  const { data: folders } = trpc.user.getTabLinks.useQuery();
  const { mutateAsync: search } = trpc.tab.searchOneLazy.useMutation();
  const utils = trpc.useUtils();
  const save = trpc.user.importTabs.useMutation({
    onSuccess: async ({ count }) => {
      await utils.user.getTabLinks.invalidate();
      setMessage(
        count
          ? `Added ${count} ${count === 1 ? "song" : "songs"} to ${folder.trim()}.`
          : `Already saved in ${folder.trim()}.`
      );
      setMatches([]);
    },
    onError: () => setMessage("Couldn’t save the songs. Try again."),
  });
  useEffect(
    () => () => {
      stop.current = true;
    },
    []
  );

  async function preview() {
    if (!file) return;
    setMessage("");
    setMatches([]);
    setTotal(0);
    stop.current = false;
    setSearching(true);
    try {
      if (file.size > 1024 * 1024) throw new Error("Choose a CSV smaller than 1 MB.");
      const songs = parseSongCsv(await file.text());
      setTotal(songs.length);
      for (const song of songs) {
        if (stop.current) break;
        const match: Match = { ...song, selected: false };
        try {
          const result = await search({ value: `${song.title} ${song.artist}`.trim(), type: "chords" });
          if (result) {
            match.tab = {
              taburl: result.taburl,
              name: result.song_name,
              artist: result.artist_name,
              type: result.type,
              version: result.version,
              loadBest: true,
            };
            match.selected =
              result.song_name.toLowerCase() === song.title.toLowerCase() &&
              (!song.artist || result.artist_name.toLowerCase() === song.artist.toLowerCase());
          }
        } catch {
          match.failed = true;
        }
        setMatches((rows) => [...rows, match]);
      }
      if (stop.current) setMessage("Search stopped. You can save the matches found so far.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn’t read the CSV.");
    } finally {
      setSearching(false);
    }
  }

  const selected = matches.flatMap(({ tab, selected }) => (tab && selected ? [{ ...tab, folder: folder.trim() }] : []));
  const busy = searching || save.isPending;
  const canSave = !busy && selected.length > 0 && !!folder.trim();
  return (
    <details className="rounded-xl border border-gray-200 dark:border-gray-600 p-3">
      <summary className="cursor-pointer font-medium">Import songs from CSV</summary>
      <div className="flex flex-col gap-3 mt-3">
        <p className="text-sm">
          Use <code>title,artist</code> or one title per line. Artist and header are optional. Preview up to 500 songs
          before saving.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            aria-label="Song CSV"
            accept=".csv,.txt,text/csv,text/plain"
            className="max-w-full text-sm file:underline file:cursor-pointer"
            disabled={busy}
            onChange={(event) => {
              const next = event.target.files?.[0];
              setFile(next);
              setFolder(next?.name.replace(/\.(csv|txt)$/i, "") ?? "");
              setMatches([]);
              setMessage("");
            }}
          />
          {searching ? (
            <PlainButton
              onClick={() => {
                stop.current = true;
              }}
            >
              Stop
            </PlainButton>
          ) : (
            <PlainButton disabled={!file || busy} className={!file || busy ? "opacity-50" : ""} onClick={preview}>
              Find chords
            </PlainButton>
          )}
        </div>
        <div role="status" className="text-sm empty:hidden">
          {searching ? `Searching ${matches.length} of ${total}…` : message}
        </div>
        {matches.length > 0 && (
          <>
            <p className="text-sm">Check the results before saving. Exact matches are ticked for you.</p>
            <ul className="max-h-80 overflow-auto divide-y divide-gray-200 dark:divide-gray-700">
              {matches.map(({ title, artist, tab, selected, failed }, index) => (
                <li key={index} className="flex items-center gap-3 py-2 text-sm">
                  <label className="flex flex-1 items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!tab || save.isPending}
                      checked={selected}
                      onChange={() =>
                        setMatches((rows) =>
                          rows.map((row, i) => (i === index ? { ...row, selected: !row.selected } : row))
                        )
                      }
                    />
                    <span className="flex-1 grid sm:grid-cols-2 gap-x-3 break-words">
                      <span>
                        {title}
                        {artist && ` — ${artist}`}
                      </span>
                      <span className="opacity-75">
                        {tab ? `${tab.name} — ${tab.artist}` : failed ? "Search failed" : "No match"}
                      </span>
                    </span>
                  </label>
                  {tab && (
                    <a href={ROUTES.BEST_TAB(tab.taburl)} target="_blank" rel="noreferrer" className="underline">
                      View
                    </a>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <label>
                Folder{" "}
                <input
                  value={folder}
                  list="csv-folders"
                  disabled={save.isPending}
                  onChange={(event) => setFolder(event.target.value)}
                  placeholder="New or existing folder"
                  className="border rounded-lg p-2 max-w-full bg-transparent"
                />
              </label>
              <datalist id="csv-folders">
                {[...new Set(["Favourites", ...(folders ?? []).map((f) => f.name)])].map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <PlainButton
                disabled={!canSave}
                className={canSave ? "" : "opacity-50"}
                onClick={() => save.mutate(selected)}
              >
                {save.isPending ? "Saving…" : `Save selected (${selected.length})`}
              </PlainButton>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
