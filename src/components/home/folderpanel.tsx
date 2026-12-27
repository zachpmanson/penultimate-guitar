import useSavedTabs from "@/hooks/useSavedTabs";
import usePlaylistImport from "@/hooks/usePlaylistImport";
import { Folder } from "@/types/user";
import { trpc } from "@/utils/trpc";
import Link from "next/link";
import PanelMenu from "./panelmenu";
import TabLink from "./tablink";
import { savedTabsCompareFn } from "@/utils/sort";
import { useConfigStore } from "@/state/config";
import BasePanel from "../shared/basepanel";

export default function FolderPanel({ folder }: { folder: Folder }) {
  const isOpen = folder.isOpen;
  const { removeFolder, setFolderOpen } = useSavedTabs();
  const setIsOpen = (v: boolean) => setFolderOpen(folder.name, v);
  const { savedTabsSort } = useConfigStore();

  const importer = usePlaylistImport();
  const getTab = trpc.tab.getTabLazy.useMutation();

  const scrapeAll = async () => {
    for (let tabLink of folder.tabs) {
      getTab.mutate(tabLink.taburl);
      await new Promise((r) => setTimeout(r, 8000));
    }
  };

  return (
    <>
      <BasePanel
        isOpen={isOpen}
        setIsOpen={setIsOpen}
        id={`folder-${folder.id}`}
        header={
          <>
            <div className="flex justify-between w-full gap-2 items-center">
              <h2 className="text-lg">{folder.name}</h2>
              {folder.imageUrl && (
                <Link href={`https://open.spotify.com/playlist/${folder.playlistUrl}`} target="_blank">
                  <img src={folder.imageUrl ?? undefined} className="w-8 h-8 rounded-sm" alt="" />
                </Link>
              )}
            </div>
          </>
        }
        footer={
          <>
            <div className="ml-2">{folder.tabs?.length} items</div>
            <PanelMenu
              menuItems={[
                ...(folder.playlistUrl
                  ? [
                      {
                        text: "View playlist on Spotify",
                        href: `https://open.spotify.com/playlist/${folder.playlistUrl}`,
                      },
                      { text: "Refresh playlist", onClick: () => importer.load(folder.playlistUrl!) },
                    ]
                  : []),
                {
                  text: "Delete",
                  onClick: () => removeFolder(folder.name),
                },
                {
                  text: "Pull all tracks",
                  onClick: () => scrapeAll(),
                },
              ]}
            />
          </>
        }
      >
        {folder.tabs.sort(savedTabsCompareFn(savedTabsSort)).map((t, j) => (
          <TabLink key={j} tablink={{ ...t, saved: true }} folder={folder.name} />
        ))}
      </BasePanel>
      {importer.dialog}
    </>
  );
}
