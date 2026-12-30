import useThemeOnMount from "@/hooks/useThemeOnMount";
import { MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import { useConfigStore } from "src/state/config";
import { MenuItem } from "../shared/basemenu";

const ThemeSwitcher = () => {
  const { theme, setTheme } = useThemeOnMount();
  const { debugMode, setDebugMode } = useConfigStore();

  const dark = theme === "dark";
  const ModeIcon = dark ? SunIcon : MoonIcon;
  return (
    <MenuItem onClick={() => setTheme(dark ? "light" : "dark")} onContextMenu={() => setDebugMode(!debugMode)}>
      <ModeIcon className="w-4" />
      {dark ? "Light mode" : "Dark mode"}
    </MenuItem>
  );
};

export default ThemeSwitcher;
