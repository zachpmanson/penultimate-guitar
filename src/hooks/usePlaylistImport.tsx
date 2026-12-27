import ImportPlaylistDialog from "@/components/dialog/importplaylistdialog";
import { trpc } from "@/utils/trpc";
import { useEffect, useState } from "react";

type PlaylistError = { message: string };

export function PlaylistSnackbar({ error }: { error: PlaylistError | null }) {
  const [dismissed, setDismissed] = useState<PlaylistError>();
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setDismissed(error), 9000);
    return () => clearTimeout(timer);
  }, [error]);
  if (!error || dismissed === error) return null;
  const message = error.message.includes("Spotify")
    ? error.message
    : "Couldn’t load this Spotify playlist. Please try again.";
  return (
    <div
      role="alert"
      className="fixed z-50 inset-x-4 bottom-5 mx-auto flex max-w-lg items-center justify-between gap-4 rounded-lg bg-gray-900 p-4 text-sm text-white shadow-lg dark:bg-gray-100 dark:text-gray-900"
    >
      <span>{message}</span>
      <button
        type="button"
        className="font-semibold text-blue-300 dark:text-blue-800"
        onClick={() => setDismissed(error)}
      >
        Dismiss
      </button>
    </div>
  );
}

// Use the same loading, error and retry behavior for links, Profile and the two home menus.
export default function usePlaylistImport() {
  const { data, error, isPending, mutate, reset } = trpc.spotify.getPlaylistLazy.useMutation();
  return {
    load: (playlistId: string) => {
      if (!isPending) mutate({ playlistId });
    },
    isPending,
    dialog: data ? (
      <ImportPlaylistDialog playlist={data} isOpen setIsOpen={() => reset()} />
    ) : (
      <PlaylistSnackbar error={error} />
    ),
  };
}
