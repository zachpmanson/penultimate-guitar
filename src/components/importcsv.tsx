import { ROUTES } from "@/constants";
import type { TabLinkDto } from "@/models/models";
import { parseSongCsv, SongQuery } from "@/utils/songCsv";
import { trpc } from "@/utils/trpc";
import { useEffect, useRef, useState } from "react";
import SaveDialog from "./dialog/savedialog";
import PlainButton from "./shared/plainbutton";

type Match = SongQuery & { tab?: TabLinkDto; selected: boolean; failed?: boolean };

export default function ImportCsv() {
  const [file, setFile] = useState<File>();
  const fileInput = useRef<HTMLInputElement>(null);
  const [choosingFolders, setChoosingFolders] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [total, setTotal] = useState(0);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");
  const stop = useRef(false);
  const { mutateAsync: search } = trpc.tab.searchOneLazy.useMutation();
  const utils = trpc.useUtils();
  const save = trpc.user.importTabs.useMutation({
    onSuccess: async ({ count }) => {
      await utils.user.getTabLinks.invalidate();
      setMessage(count ? "Saved to the selected folders." : "Already saved in the selected folders.");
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

  const selected = matches.flatMap(({ tab, selected }) => (tab && selected ? [tab] : []));
  const busy = searching || save.isPending;
  const canSave = !busy && selected.length > 0;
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
            ref={fileInput}
            hidden
            accept=".csv,.txt,text/csv,text/plain"
            disabled={busy}
            onChange={(event) => {
              const next = event.target.files?.[0];
              setFile(next);
              event.target.value = "";
              setMatches([]);
              setMessage("");
            }}
          />
          <PlainButton disabled={busy} onClick={() => fileInput.current?.click()}>
            Browse files
          </PlainButton>
          <span className="text-sm break-all">{file?.name ?? "No file selected"}</span>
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
            <PlainButton
              disabled={!canSave}
              className={canSave ? "self-start" : "self-start opacity-50"}
              onClick={() => setChoosingFolders(true)}
            >
              {save.isPending ? "Saving…" : `Save selected (${selected.length})`}
            </PlainButton>
            {choosingFolders && (
              <SaveDialog
                isOpen={choosingFolders}
                setIsOpen={setChoosingFolders}
                onSave={(folders) =>
                  save.mutate(folders.flatMap((folder) => selected.map((tab) => ({ ...tab, folder }))))
                }
              />
            )}
          </>
        )}
      </div>
    </details>
  );
}
