import type { TabLinkDto } from "@/models/models";
import { importLocalTabs } from "@/state/savedTabs";
import { parseSongCsv } from "@/utils/songCsv";
import { useMutation } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import { useEffect, useRef, useState } from "react";
import { FolderPicker } from "./dialog/savedialog";
import BaseDialog from "./shared/basedialog";
import ImportProgress from "./shared/importprogress";
import PlainButton from "./shared/plainbutton";

export default function ImportCsv() {
  const [open, setOpen] = useState(false);
  const { data: identity } = trpc.auth.whoami.useQuery();
  return (
    <>
      <PlainButton noPadding className="text-sm px-2 py-2" disabled={!identity} onClick={() => setOpen(true)}>
        Import CSV
      </PlainButton>
      {open && identity && <ImportDialog key={identity.user} local={!identity.user} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportDialog({ local, onClose }: { local: boolean; onClose: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState("");
  const [folders, setFolders] = useState<string[]>([]);
  const [matches, setMatches] = useState<TabLinkDto[]>([]);
  const [progress, setProgress] = useState<{ found: number; completed: number; total: number }>();
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState("");
  const stop = useRef(false);
  const { mutateAsync: search } = trpc.tab.searchOneLazy.useMutation();
  const utils = trpc.useUtils();
  const { mutate, reset, isIdle, isPending, isError } = useMutation({
    mutationFn: async ({ tabs, names }: { tabs: TabLinkDto[]; names: string[] }) => {
      if (local) return importLocalTabs(tabs, names);
      return utils.client.user.importTabs.mutate(names.flatMap((folder) => tabs.map((tab) => ({ ...tab, folder }))));
    },
    onSuccess: async ({ count }) => {
      if (!local) await utils.user.getTabLinks.invalidate();
      setMessage(count ? "Saved to the selected folders." : "Already saved in the selected folders.");
      setMatches([]);
    },
    onError: () => setMessage("Couldn’t save the songs."),
  });

  // The folder choice and search can finish in either order. Only publish a completed search.
  useEffect(() => {
    if (isIdle && folders.length && matches.length) {
      mutate({ tabs: matches, names: folders });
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
        setMessage("No matching songs found.");
      }
      setMatches(found);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn’t read the CSV.");
    } finally {
      setSearching(false);
    }
  }

  const choosing = !folders.length && progress && (searching || matches.length > 0) && !stop.current;
  return (
    <BaseDialog
      isOpen
      title="Import songs from CSV"
      description={local ? "Saves to this browser." : "Saves to your account."}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3 max-h-[calc(100dvh-10rem)] overflow-y-auto">
        {!progress && (
          <p className="text-sm">
            Use <code>title,artist</code> or one title per line. Up to 500 songs. Matches save automatically once you
            choose folders.
          </p>
        )}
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
          {!searching && !isPending && !choosing && (
            <PlainButton onClick={() => fileInput.current?.click()}>Browse files</PlainButton>
          )}
          {filename && <span className="text-sm break-all">{filename}</span>}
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
        {progress && <ImportProgress {...progress} />}
        {choosing && <FolderPicker onSave={setFolders} />}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span role="status">
            {isPending ? "Saving…" : message || (folders.length ? `Saving to ${folders.join(", ")}` : "")}
          </span>
          {isError && <PlainButton onClick={() => reset()}>Retry</PlainButton>}
          <PlainButton onClick={onClose}>Close</PlainButton>
        </div>
      </div>
    </BaseDialog>
  );
}
