import type { TabType } from "@/models/models";

const folderOrder = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });

export function pickerFolders(names: string[]) {
  const folders = new Set(names);
  folders.delete("Favourites");
  return ["Favourites", ...Array.from(folders).sort(folderOrder.compare)];
}

type SortableTab = { type: TabType; version: number };
/**
 * Sort by type, then version
 */
export const tabCompareFn = (a: SortableTab, b: SortableTab) => {
  if (a.type < b.type) {
    return -1;
  }
  if (a.type > b.type) {
    return 1;
  }
  return a.version - b.version;
};

export function sortByName(s1: string, s2: string) {
  return s1 > s2 ? 1 : -1;
}

export type SavedTabsSort = "name" | "artist";

type SortableTabLink = { name: string | null; artist: string | null };
/**
 * Sort by song name or artist, using the other field to break ties
 */
export function savedTabsCompareFn(sortBy: SavedTabsSort) {
  return (a: SortableTabLink, b: SortableTabLink) => {
    const [first, second]: (keyof SortableTabLink)[] = sortBy === "artist" ? ["artist", "name"] : ["name", "artist"];
    const aKey = [a[first] ?? "", a[second] ?? ""];
    const bKey = [b[first] ?? "", b[second] ?? ""];
    if (aKey[0] !== bKey[0]) return sortByName(aKey[0], bKey[0]);
    return sortByName(aKey[1], bKey[1]);
  };
}
