import { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { colorsFor, palettes } from "./palettes";
import "./themes.css";

const Settings = createContext(null);
export const useSettings = () => useContext(Settings);
export const modes = ["Light", "Dark", "System"];
const key = "presents.theme";

function readPreference() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Object.hasOwn(palettes, saved.name) && modes.includes(saved.mode)) {
      return saved;
    }
  } catch { /* Storage may be disabled. */ }
  return { name: "Princess", mode: "Light" };
}

export default function ThemeSettings({ children }) {
  const [{ name, mode }, setPreference] = useState(readPreference);
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const dark = mode === "System" ? prefersDark : mode === "Dark";
  const colors = useMemo(() => colorsFor(name, dark), [name, dark]);
  const theme = useMemo(() => createTheme({
    palette: {
      mode: dark ? "dark" : "light",
      primary: { main: colors.primary },
      background: { paper: colors.surface },
      text: { primary: colors.text },
    },
  }), [colors, dark]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (name !== "Princess" || dark) root.dataset.palette = name;
    root.style.colorScheme = dark ? "dark" : "light";
    for (const [token, value] of Object.entries(colors)) {
      root.style.setProperty("--palette-" + token, value);
    }
    return () => {
      delete root.dataset.palette;
      root.style.removeProperty("color-scheme");
      for (const token of Object.keys(colors)) root.style.removeProperty("--palette-" + token);
    };
  }, [colors, name, dark]);

  function select(next) {
    setPreference(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { /* Keep the selection in memory for this visit. */ }
  }

  return (
    <Settings.Provider value={{ name, mode, dark, colors, select }}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </Settings.Provider>
  );
}
