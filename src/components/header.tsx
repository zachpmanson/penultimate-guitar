import { ROUTES } from "@/constants";
import useSavedTabs from "@/hooks/useSavedTabs";
import useThemeOnMount from "@/hooks/useThemeOnMount";
import useUser from "@/hooks/useUser";
import { Menu } from "@headlessui/react";
import { EllipsisHorizontalIcon } from "@heroicons/react/24/solid";
import Link from "next/link";
import { useState } from "react";
import ThemeSwitcher from "./buttons/themeswitcher";
import IconShuffle from "./icons/IconShuffle";
import ImportCsv from "./importcsv";
import SearchBox from "./search/searchbox";
import PlainButton from "./shared/plainbutton";

export default function Header() {
  const { theme } = useThemeOnMount();

  const { user } = useUser();
  const { flatTabs } = useSavedTabs();
  const allSaved = flatTabs.map((t) => t.taburl);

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
              href={ROUTES.TAB(allSaved[Math.floor(Math.random() * allSaved.length)])}
              disabled={allSaved.length === 0}
              className="flex items-center justify-center w-8 h-8"
              noPadding
              title={allSaved.length === 0 ? "Save some tabs to shuffle!" : "Random saved tab"}
            >
              <IconShuffle className="w-4 h-4" color={theme === "dark" ? "white" : "black"} />
            </PlainButton>
            <HeaderMenu />
            <ThemeSwitcher />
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
      <Menu as="div" className="relative">
        <Menu.Button
          aria-label="More actions"
          className="flex items-center justify-center w-8 h-8 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-900 dark:hover:bg-gray-700"
        >
          <EllipsisHorizontalIcon className="w-5 h-5" />
        </Menu.Button>
        <Menu.Items className="absolute left-1/2 -translate-x-1/2 z-20 mt-2 w-32 rounded-md bg-white dark:bg-gray-800 p-1 shadow-lg ring-1 ring-gray-500/20 focus:outline-hidden">
          <Menu.Item>
            <button
              className="w-full rounded-md p-2 text-left text-sm data-[headlessui-state~=active]:bg-blue-700 data-[headlessui-state~=active]:text-white"
              onClick={() => setImportOpen(true)}
            >
              Import CSV
            </button>
          </Menu.Item>
        </Menu.Items>
      </Menu>
      {importOpen && <ImportCsv onClose={() => setImportOpen(false)} />}
    </>
  );
}
