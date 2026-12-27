import useSavedTabs from "@/hooks/useSavedTabs";
import { BookmarkIcon } from "@heroicons/react/24/outline";
import ImportCsv from "../importcsv";
import TabLink from "./tablink";
import { Load } from "../loadingspinner";
import FolderPanel from "./folderpanel";
import { SavedTabsSort, savedTabsCompareFn, sortByName } from "@/utils/sort";
import { useConfigStore } from "@/state/config";

export default function SavedTabs() {
  const { savedTabs, flatTabs, isLoadingTabs } = useSavedTabs();
  const { savedTabsSort, setSavedTabsSort } = useConfigStore();
  const allSaved = flatTabs.map((t) => t.taburl);

  const favourites = savedTabs.find((f) => f.name === "Favourites");
  return (
    <div>
      <div>
        <div className="pt-4 flex flex-wrap items-center gap-2">
          <h1 className="mr-auto text-lg sm:text-xl">Favourites</h1>
          <div className="flex items-center gap-1">
            <ImportCsv />
            <select
              className="py-2 px-1 rounded-sm text-sm"
              aria-label="Sort favourites"
              onChange={(e) => setSavedTabsSort(e.target.value as SavedTabsSort)}
              value={savedTabsSort}
            >
              <option value="name">Song name</option>
              <option value="artist">Artist</option>
            </select>
          </div>
        </div>
        <Load isLoading={isLoadingTabs}>
          {allSaved.length === 0 ? (
            <div className="flex flex-col gap-1 mt-2">
              <p className="text-center">
                You have no saved tabs yet! Press <BookmarkIcon className="h-[1em] inline-block" /> to save a tab.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1 mt-2">
              <>
                {favourites && (
                  <div className="flex flex-col gap-1">
                    {favourites.tabs.sort(savedTabsCompareFn(savedTabsSort)).map((t, j) => (
                      <TabLink key={j} tablink={{ ...t, saved: true }} folder={favourites.name} />
                    ))}
                  </div>
                )}
                {savedTabs
                  .sort((a, b) => sortByName(a.name, b.name))
                  .filter((f) => f.name !== "Favourites")
                  .map((folder, i) => (
                    <FolderPanel folder={folder} key={`${i}-${folder.name}`} />
                  ))}
              </>
            </div>
          )}
        </Load>
      </div>
    </div>
  );
}
