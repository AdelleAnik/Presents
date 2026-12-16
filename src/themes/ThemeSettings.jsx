import { createContext, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import { colorsFor, palettes } from "./palettes";
import "./themes.css";

const Settings = createContext(null);
export const useSettings = () => useContext(Settings);
export const modes = ["Light", "Dark", "System"];
const defaultTheme = { name: "Princess", mode: "Light" };

function valid(value) {
  return typeof value?.name === "string" && Object.hasOwn(palettes, value.name) && modes.includes(value.mode);
}

// The parent remounts this provider for each Clerk session.
export default function ThemeSettings({ children, user, onAppearance }) {
  const remote = user?.unsafeMetadata?.presentsTheme;
  const [preference, setPreference] = useState(() =>
    valid(remote) ? remote : defaultTheme
  );
  const { name, mode } = preference;
  const [status, setStatus] = useState("account");
  const pending = useRef(null);
  const busy = useRef(false);
  const revision = useRef(0);

  // Serialize updates and coalesce clicks while the previous request is in flight.
  async function save(next) {
    revision.current++;
    pending.current = next;
    if (busy.current) return;
    busy.current = true;
    setStatus("saving");
    while (pending.current) {
      const value = pending.current;
      pending.current = null;
      try {
        await user.update({ unsafeMetadata: {
          ...user.unsafeMetadata, presentsTheme: { name: value.name, mode: value.mode },
        } });
        if (!pending.current) setStatus("account");
      } catch {
        if (!pending.current) setStatus("failed");
      }
    }
    busy.current = false;
  }

  useLayoutEffect(() => {
    if (!user || status !== "account") return;
    let active = true;
    async function refresh() {
      if (busy.current || document.hidden) return;
      const request = ++revision.current;
      try {
        const updated = await user.reload();
        const value = updated.unsafeMetadata?.presentsTheme;
        if (active && request === revision.current && valid(value)) setPreference(value);
      } catch { /* Retain the current palette when offline. */ }
    }
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [user, status]);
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
    onAppearance?.({ colors, dark });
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
  }, [colors, name, dark, onAppearance]);

  function select(next) {
    if (!user || !valid(next)) return;
    setPreference(next);
    save(next);
  }

  return (
    <Settings.Provider value={user ? { name, mode, dark, colors, select, status } : null}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </Settings.Provider>
  );
}
