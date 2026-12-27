import type { TabLinkDto } from "@/models/models";
import { parseSongCsv } from "@/utils/songCsv";
import { trpc } from "@/utils/trpc";
import { useEffect, useRef, useState } from "react";
import SaveDialog from "./dialog/savedialog";
import ImportProgress from "./shared/importprogress";
import PlainButton from "./shared/plainbutton";

export default function ImportCsv() {
  const fileInput = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState("");
  const [choosingFolders, setChoosingFolders] = useState(false);
  const [folders, setFolders] = useState<string[]>([]);
  const [matches, setMatches] = useState<TabLinkDto[]>([]);
  const [progress, setProgress] = useState<{ found: number; completed: number; total: number }>();
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");
  const stop = useRef(false);
  const { mutateAsync: search } = trpc.tab.searchOneLazy.useMutation();
  const utils = trpc.useUtils();
  const { mutate, reset, isIdle, isPending, isError } = trpc.user.importTabs.useMutation({
    onSuccess: async ({ count }) => {
      await utils.user.getTabLinks.invalidate();
      setMessage(count ? "Saved to the selected folders." : "Already saved in the selected folders.");
      setMatches([]);
    },
    onError: () => setMessage("Couldn’t save the songs."),
  });

  // The folder choice and search can finish in either order. Only publish a completed search.
  useEffect(() => {
    if (isIdle && folders.length && matches.length) {
      mutate(folders.flatMap((folder) => matches.map((tab) => ({ ...tab, folder }))));
    }
  }, [folders, matches, isIdle, mutate]);

  useEffect(
    () => () => {
      stop.current = true;
    },
    []
  );

  async function start(file: File) {
    reset();
    setFilename(file.name);
    setMessage("");
    setFolders([]);
    setMatches([]);
    setProgress(undefined);
    stop.current = false;
    setSearching(true);
    try {
      if (file.size > 1024 * 1024) throw new Error("Choose a CSV smaller than 1 MB.");
      const songs = parseSongCsv(await file.text());
      if (stop.current) return;
      const found: TabLinkDto[] = [];
      setProgress({ found: 0, completed: 0, total: songs.length });
      setChoosingFolders(true);
      for (const [index, song] of songs.entries()) {
        const result = await search({ value: `${song.title} ${song.artist}`.trim(), type: "chords" }).catch(() => null);
        if (stop.current) return;
        // Keep the previous auto-selection rule: don't silently import a different song or artist.
        if (
          result &&
          result.song_name.toLowerCase() === song.title.toLowerCase() &&
          (!song.artist || result.artist_name.toLowerCase() === song.artist.toLowerCase())
        ) {
          found.push({
            taburl: result.taburl,
            name: result.song_name,
            artist: result.artist_name,
            type: result.type,
            version: result.version,
            loadBest: true,
          });
        }
        setProgress({ found: found.length, completed: index + 1, total: songs.length });
      }
      if (!found.length) {
        setChoosingFolders(false);
        setMessage("No matching songs found.");
      }
      setMatches(found);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn’t read the CSV.");
    } finally {
      setSearching(false);
    }
  }

  const bar = progress && <ImportProgress {...progress} />;
  return (
    <details className="rounded-xl border border-gray-200 dark:border-gray-600 p-3">
      <summary className="cursor-pointer font-medium">Import songs from CSV</summary>
      <div className="flex flex-col gap-3 mt-3">
        <p className="text-sm">
          Use <code>title,artist</code> or one title per line. Up to 500 songs. Matches save automatically once you
          choose folders.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInput}
            hidden
            accept=".csv,.txt,text/csv,text/plain"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void start(file);
            }}
          />
          <PlainButton disabled={searching || isPending} onClick={() => fileInput.current?.click()}>
            Browse files
          </PlainButton>
          <span className="text-sm break-all">{filename || "No file selected"}</span>
          {searching && (
            <PlainButton
              onClick={() => {
                stop.current = true;
                setMessage("Search stopped. Nothing saved.");
              }}
            >
              Stop
            </PlainButton>
          )}
        </div>
        {choosingFolders ? (
          <SaveDialog isOpen setIsOpen={setChoosingFolders} onSave={setFolders}>
            {bar}
          </SaveDialog>
        ) : (
          bar
        )}
        <div className="flex flex-wrap items-center gap-2 text-sm empty:hidden">
          {!folders.length && (searching || matches.length > 0) && progress && (
            <PlainButton onClick={() => setChoosingFolders(true)}>Choose folders</PlainButton>
          )}
          <span role="status">
            {isPending ? "Saving…" : message || (folders.length ? `Saving to ${folders.join(", ")}` : "")}
          </span>
          {isError && <PlainButton onClick={() => reset()}>Retry</PlainButton>}
        </div>
      </div>
    </details>
  );
}
