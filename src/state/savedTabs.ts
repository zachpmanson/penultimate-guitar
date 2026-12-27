import { AltVersion, SavedUserTabLinks, TabLinkDto } from "@/models/models";
import { Folder } from "@/types/user";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type SavedTabsState = {
  savedTabs: { [key: string]: Folder[] };
};

// Merge in one persisted update, leaving previous versions and unselected folders alone.
export function importLocalTabs(tabs: TabLinkDto[], names: string[]) {
  const { savedTabs, setUserAllFolders, setAllSavedTabs } = useSavedTabsStore.getState();
  const key = "@localStorage";
  const folders = [...(savedTabs[key] ?? [])];
  const uniqueTabs = [...new Map(tabs.map((tab) => [tab.taburl, tab])).values()];
  let count = 0;
  for (const name of names) {
    const index = folders.findIndex((f) => f.name === name);
    const folder = folders[index] ?? {
      name,
      userId: key,
      id: 0,
      imageUrl: null,
      playlistUrl: null,
      isOpen: false,
      tabs: [],
    };
    const existing = new Set(folder.tabs.map((tab) => tab.taburl));
    const additions = uniqueTabs
      .filter((tab) => !existing.has(tab.taburl))
      .map((tab) => ({
        ...tab,
        type: tab.type ?? null,
        version: tab.version ?? null,
      }));
    count += additions.length;
    folders[index === -1 ? folders.length : index] = { ...folder, tabs: [...folder.tabs, ...additions] };
  }
  if (count) {
    try {
      setUserAllFolders(folders, key);
    } catch (error) {
      // Zustand updates memory before localStorage can reject an over-quota write.
      setAllSavedTabs(savedTabs);
      throw error;
    }
  }
  return { count };
}

type SavedTabsActions = {
  addTabLink: (newTab: TabLinkDto, userId: string, folderName: string) => void;
  removeSavedTab: (newTab: TabLinkDto, userId: string, folderName: string) => void;
  setTabFolders: (tab: TabLinkDto, folders: string[], userId: string) => void;
  removeFolder: (folder: string, userId?: string) => void;
  setUserAllFolders: (tab: Omit<Folder, "isOpen">[], userId: string) => void;
  setAllSavedTabs: (newValue: SavedUserTabLinks) => void;
  setBestTab: (userId: string, oldTaburl: string, newTab: AltVersion) => void;
  setFolderOpen: (userId: string, folderName: string, isOpen: boolean) => void;
};

export const useSavedTabsStore = create<SavedTabsState & SavedTabsActions>()(
  persist(
    (set) => ({
      savedTabs: { "@localStorage": [] },

      addTabLink: (tab: TabLinkDto, userId: string, folderName: string) => {
        set((old) => {
          let folderIndex = old.savedTabs[userId]?.findIndex((f) => f.name === folderName);

          const n = { ...old };

          if (folderIndex === -1) {
            // create new folder and add tab to it
            n.savedTabs[userId].push({
              name: folderName,
              id: 0,
              userId,
              tabs: [
                {
                  taburl: tab.taburl,
                  name: tab.name,
                  artist: tab.artist,
                  type: tab.type ?? null,
                  version: tab.version ?? null,
                  loadBest: tab.loadBest ?? null,
                },
              ],
              isOpen: false,
              playlistUrl: null,
              imageUrl: null,
            });
          } else {
            const tabIndex = old.savedTabs[userId][folderIndex].tabs.findIndex((t) => t.taburl === tab.taburl);

            if (tabIndex === -1) {
              // add tab to folder
              n.savedTabs[userId][folderIndex].tabs.push({
                taburl: tab.taburl,
                name: tab.name,
                artist: tab.artist,
                type: tab.type ?? null,
                version: tab.version ?? null,
                loadBest: tab.loadBest ?? null,
              });
            } else {
              // update tab in folder
              n.savedTabs[userId][folderIndex].tabs[tabIndex] = {
                taburl: tab.taburl,
                name: tab.name,
                artist: tab.artist,
                type: tab.type ?? null,
                version: tab.version ?? null,
                loadBest: tab.loadBest ?? null,
              };
            }
          }
          console.log({ n });

          return n;
        });
      },
      removeSavedTab: (tab: TabLinkDto, userId: string, folderName: string) => {
        set((old) => {
          let n = { ...old };
          let folderIndex = n.savedTabs[userId]?.findIndex((f) => f.name === folderName);

          if (folderIndex === -1) return old;

          n.savedTabs[userId][folderIndex].tabs = n.savedTabs[userId][folderIndex].tabs.filter(
            (t) => !(t.taburl === tab.taburl)
          );

          return n;
        });
      },
      setTabFolders: (tab: TabLinkDto, desiredFolders: string[], userId: string) => {
        console.log("setTabFolders", { tab, desiredFolders, userId });
        set((old) => {
          let n = { ...old };
          console.log({ n });
          for (let [i, folder] of n.savedTabs[userId].entries()) {
            const tabIndex = folder.tabs.findIndex((t) => t.taburl === tab.taburl);

            const positionInDesiredFolders = desiredFolders.findIndex((f) => f === folder.name);
            const weWantItInFolder = positionInDesiredFolders !== -1;
            const existsInFolder = tabIndex !== -1;
            if (!existsInFolder && weWantItInFolder) {
              folder.tabs.push({
                taburl: tab.taburl,
                name: tab.name,
                artist: tab.artist,
                type: tab.type ?? null,
                version: tab.version ?? null,
                loadBest: tab.loadBest ?? null,
              });
            } else if (existsInFolder && !weWantItInFolder) {
              folder.tabs = folder.tabs.filter((t) => t.taburl !== tab.taburl);
            }

            n.savedTabs[userId][i] = folder;

            if (weWantItInFolder) {
              console.log("splicing", {
                desiredFolders,
                positionInDesiredFolders,
              });
              // delete desiredFolders[positionInDesiredFolders];
              desiredFolders.splice(positionInDesiredFolders, 1);
            }
          }
          console.log({ desiredFolders });

          for (let folder of desiredFolders) {
            n.savedTabs[userId].push({
              name: folder,
              id: 0,
              userId,
              tabs: [
                {
                  taburl: tab.taburl,
                  name: tab.name,
                  artist: tab.artist,
                  type: tab.type ?? null,
                  version: tab.version ?? null,
                  loadBest: tab.loadBest ?? null,
                },
              ],
              playlistUrl: null,
              imageUrl: null,
              isOpen: false,
            });
          }

          return n;
        });
      },

      removeFolder: (folder: string, userId?: string) => {
        const userKey = userId ?? "@localStorage";
        set((old) => {
          let n = { ...old };

          n.savedTabs[userKey] = n.savedTabs[userKey].filter((f) => f.name !== folder);

          return n;
        });
      },

      setUserAllFolders: (folders: Omit<Folder, "isOpen">[], userId: string) => {
        set((old) => {
          const isOpenMap = new Map<string, boolean>();
          for (let [name, isOpen] of (old.savedTabs[userId] ?? []).map((f) => [f.name, f.isOpen] as const)) {
            isOpenMap.set(name, isOpen);
          }

          const mergedFolders = folders.map((f) => ({
            ...f,
            isOpen: isOpenMap.get(f.name) ?? false,
          }));
          return {
            savedTabs: { ...old.savedTabs, [userId]: mergedFolders },
          };
        });
      },
      setAllSavedTabs: (newValue: SavedUserTabLinks) => {
        set({ savedTabs: newValue });
      },

      setBestTab: (userId: string, oldTaburl: string, newTab: AltVersion) => {
        set((old) => {
          let n = { ...old };
          for (let [i, folder] of n.savedTabs[userId].entries()) {
            for (let [j, tab] of folder.tabs.entries()) {
              if (tab.taburl === oldTaburl && tab.loadBest) {
                n.savedTabs[userId][i].tabs[j] = {
                  ...tab,
                  ...newTab,
                  loadBest: false,
                };
              }
            }
          }
          return n;
        });
      },

      setFolderOpen: (userId: string, folderName: string, isOpen: boolean) => {
        set((old) => {
          let n = { ...old };
          for (let [i, folder] of n.savedTabs[userId].entries()) {
            if (folder.name === folderName) {
              folder.isOpen = isOpen;
            }
          }
          console.debug(`setFolderOpen`, { n });
          return n;
        });
      },
    }),
    {
      name: "saved-tabs-storage",
      version: 1, // a migration will be triggered if the version in the storage mismatches this one
      migrate: (persistedState: any, version): SavedTabsState => {
        if (version === 0) {
          type v0 = {
            savedTabs: {
              [key: string]: {
                id: string;
                taburl: string;
                folder: string;
                name: string;
                artist: string;
                type: string;
                version: number;
                spotifyUserId?: string;
                saved?: boolean;
              }[];
            };
          };
          const v0PersistedState = persistedState as v0;

          for (const [key, value] of Object.entries(v0PersistedState.savedTabs)) {
            let folders: Record<string, Folder> = {};
            for (const tablink of value) {
              folders[tablink.folder ?? "Favourites"] = {
                name: tablink.folder ?? "Favourites",
                id: -1, // does this matter in local?
                userId: tablink.spotifyUserId ?? "@localStorage",
                imageUrl: null,
                playlistUrl: null,
                tabs: [],
                isOpen: false,
              };
            }

            for (const tablink of value) {
              folders[tablink.folder ?? "Favourites"].tabs.push({
                taburl: tablink.taburl,
                name: tablink.name ?? null,
                artist: tablink.artist ?? null,
                type: tablink.type ?? null,
                version: tablink.version ?? null,
                loadBest: null,
              });
            }

            persistedState.savedTabs[key] = Object.values(folders);
          }
          // if the stored value is in version 0, we rename the field to the new name
        }

        return persistedState;
      },
    }
  )
);
