import { ROUTES } from "@/constants";
import useSavedTabs from "@/hooks/useSavedTabs";
import useThemeOnMount from "@/hooks/useThemeOnMount";
import useUser from "@/hooks/useUser";
import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useState } from "react";
import ThemeSwitcher from "./buttons/themeswitcher";
import IconShuffle from "./icons/IconShuffle";
import ImportCsv from "./importcsv";
import SearchBox from "./search/searchbox";
import BaseMenu, { MenuItem } from "./shared/basemenu";
import PlainButton from "./shared/plainbutton";

export default function Header() {
  const { theme } = useThemeOnMount();

  const { user } = useUser();
  const { flatTabs } = useSavedTabs();
  const shuffleTab = flatTabs.length ? flatTabs[Math.floor(Math.random() * flatTabs.length)] : undefined;

  return (
    <div className="no-print">
      <div className="flex justify-between m-auto max-w-2xl flex-wrap gap-2 flex-1">
        <div className="flex justify-center items-center gap-2">
          <Link href="/">
            <h1 className="m-auto w-fit font-bold">Penultimate Guitar</h1>
          </Link>
        </div>
        <div className="flex gap-4 items-center">
          <div className="flex gap-2 items-center">
            <PlainButton
              href={shuffleTab ? ROUTES.TAB(shuffleTab.taburl) : undefined}
              disabled={!shuffleTab}
              className="flex items-center justify-center w-8 h-8"
              noPadding
              title={shuffleTab ? "Random saved tab" : "Save some tabs to shuffle!"}
            >
              <IconShuffle className="w-4 h-4" color={theme === "dark" ? "white" : "black"} />
            </PlainButton>
            <HeaderMenu />
          </div>

          {user ? (
            <Link prefetch={false} href="/profile">
              <span className="m-auto w-fit">{user}</span>
            </Link>
          ) : (
            <a href="/login">
              <span className="m-auto w-fit">Login</span>
            </a>
          )}
        </div>
      </div>
      <SearchBox />
    </div>
  );
}

function HeaderMenu() {
  const [importOpen, setImportOpen] = useState(false);

  return (
    <>
      <BaseMenu
        label="More actions"
        align="center"
        buttonClassName="flex items-center justify-center w-8 h-8 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-900 dark:hover:bg-gray-700"
      >
        <MenuItem onClick={() => setImportOpen(true)}>
          <ArrowUpTrayIcon className="w-4" />
          Import CSV
        </MenuItem>
        <ThemeSwitcher />
      </BaseMenu>
      {importOpen && <ImportCsv onClose={() => setImportOpen(false)} />}
    </>
  );
}
