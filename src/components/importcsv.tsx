import type { TabLinkDto } from "@/models/models";
import { importLocalTab } from "@/state/savedTabs";
import { parseSongCsv, type SongQuery } from "@/utils/songCsv";
import { trpc } from "@/utils/trpc";
import { useEffect, useRef, useState } from "react";
import DialogButton from "./buttons/dialogbutton";
import { FolderPicker } from "./dialog/savedialog";
import BaseDialog from "./shared/basedialog";
import ImportProgress from "./shared/importprogress";
import PlainButton from "./shared/plainbutton";

export default function ImportCsv() {
  const [open, setOpen] = useState(false);
  const { data: identity, isError } = trpc.auth.whoami.useQuery();
  const close = () => setOpen(false);
  return (
    <>
      <PlainButton noPadding className="text-sm px-2 py-2" onClick={() => setOpen(true)}>
        Import CSV
      </PlainButton>
      {open &&
        (identity ? (
          <ImportDialog key={identity.user} local={!identity.user} onClose={close} />
        ) : (
          <BaseDialog isOpen title="Import songs from CSV" onClose={close}>
            <p role="status">{isError ? "Couldn’t load your library. Reload and try again." : "Loading library…"}</p>
            <PlainButton onClick={close}>Close</PlainButton>
          </BaseDialog>
        ))}
    </>
  );
}

type ImportJob = { filename: string; folders: string[]; songs: SongQuery[] };

function ImportDialog({ local, onClose }: { local: boolean; onClose: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const stop = useRef(false);
  const [job, setJob] = useState<ImportJob>();
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ found: 0, completed: 0 });
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const { mutateAsync: search } = trpc.tab.searchOneLazy.useMutation();
  const { mutateAsync: save } = trpc.user.importTabs.useMutation();
  const utils = trpc.useUtils();

  useEffect(
    () => () => {
      stop.current = true;
    },
    []
  );

  async function start(file: File, folders: string[]) {
    if (running || !folders.length) return;
    stop.current = false;
    setRunning(true);
    setMessage("");
    try {
      if (file.size > 1024 * 1024) throw new Error("Choose a CSV smaller than 1 MB.");
      const songs = parseSongCsv(await file.text());
      if (stop.current) return;
      const next = { filename: file.name, folders, songs };
      setJob(next);
      await run(next);
    } catch (error) {
      setRunning(false);
      setMessage(error instanceof Error ? error.message : "Couldn’t read the CSV.");
    }
  }

  async function run({ songs, folders }: ImportJob) {
    setRunning(true);
    setMessage("");
    setFailed(false);
    let { found, completed } = progress;
    try {
      while (!stop.current && completed < songs.length) {
        const { title, artist } = songs[completed];
        const result = await search({ value: `${title} ${artist}`.trim(), type: "chords" }).catch(() => null);
        if (stop.current) break;
        if (
          result &&
          result.song_name.toLowerCase() === title.toLowerCase() &&
          (!artist || result.artist_name.toLowerCase() === artist.toLowerCase())
        ) {
          const tab: TabLinkDto = {
            taburl: result.taburl,
            name: result.song_name,
            artist: result.artist_name,
            type: result.type,
            version: result.version,
            loadBest: true,
          };
          // Commit before looking up the next song. Retry resumes at the first unsaved row.
          if (local) importLocalTab(tab, folders);
          else await save(folders.map((folder) => ({ ...tab, folder })));
          found++;
        }
        completed++;
        setProgress({ found, completed });
      }
      setMessage(
        stop.current ? "Stopped. Saved songs were kept." : found ? "Import complete." : "No matching songs found."
      );
    } catch {
      setFailed(true);
      setMessage("Couldn’t save the song. Earlier saves were kept.");
    } finally {
      setRunning(false);
      if (!local && found) void utils.user.getTabLinks.invalidate();
    }
  }

  const close = () => {
    stop.current = true;
    onClose();
  };

  return (
    <BaseDialog
      isOpen
      title="Import songs from CSV"
      description={local ? "Saves to this browser." : "Saves to your account."}
      onClose={close}
    >
      <div className="flex flex-col gap-3 max-h-[calc(100dvh-10rem)] overflow-y-auto">
        {!job ? (
          <>
            <p className="text-sm">Choose folders first. Selecting a file starts saving matches immediately.</p>
            <p className="text-sm">
              Use <code>title,artist</code> or one title per line. Up to 500 songs.
            </p>
            <FolderPicker>
              {(folders) => (
                <>
                  <input
                    type="file"
                    ref={fileInput}
                    hidden
                    accept=".csv,.txt,text/csv,text/plain"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void start(file, folders);
                    }}
                  />
                  <DialogButton disabled={!folders.length || running} onClick={() => fileInput.current?.click()}>
                    Browse files
                  </DialogButton>
                </>
              )}
            </FolderPicker>
          </>
        ) : (
          <>
            <div className="break-all">{job.filename}</div>
            <p className="text-sm break-words">Folders: {job.folders.join(", ")}</p>
            <ImportProgress {...progress} total={job.songs.length} />
          </>
        )}
        <span className="text-sm empty:hidden" role="status">
          {message}
        </span>
        {job && (
          <div className="flex justify-end gap-2">
            {failed && <PlainButton onClick={() => void run(job)}>Retry</PlainButton>}
            {running ? (
              <PlainButton
                onClick={() => {
                  stop.current = true;
                  setMessage("Stopping…");
                }}
              >
                Stop
              </PlainButton>
            ) : (
              <DialogButton onClick={close}>Close</DialogButton>
            )}
          </div>
        )}
      </div>
    </BaseDialog>
  );
}
