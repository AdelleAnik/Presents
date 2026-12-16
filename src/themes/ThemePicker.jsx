import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import HeaderTooltip from "../Components/HeaderTooltip";
import Palette from "@mui/icons-material/PaletteOutlined";
import Check from "@mui/icons-material/CheckRounded";
import Close from "@mui/icons-material/CloseRounded";
import { modes, useSettings } from "./ThemeSettings";
import { palettes } from "./palettes";
import "./ThemePicker.css";

export default function ThemePicker() {
  const [open, setOpen] = useState(false);
  const settings = useSettings();
  if (!settings) return null;
  const { mode, name, select, dark, status } = settings;
  const close = () => setOpen(false);

  return (
    <>
      <HeaderTooltip title="Pick your colors ✨">
        <button className="theme-trigger" aria-haspopup="dialog" aria-label="Themes" onClick={() => setOpen(true)}>
          <Palette fontSize="small" />
        </button>
      </HeaderTooltip>
      <Dialog open={open} onClose={close} aria-labelledby="themes-title" className="theme-dialog">
        <div className="theme-heading">
          <h2 id="themes-title">Themes</h2>
          <button aria-label="Close themes" onClick={close}><Close /></button>
        </div>
        <div className="theme-modes" role="group" aria-label="Appearance">
          {modes.map(value => (
            <button key={value} aria-pressed={mode === value} onClick={() => select({ name, mode: value })}>
              {value}
            </button>
          ))}
        </div>
        <div className="theme-grid" role="group" aria-label="Palette">
          {Object.entries(palettes).map(([label, variants]) => {
            const [start, end, primary, accent] = variants[dark ? "Dark" : "Light"];
            return (
              <button key={label} aria-pressed={name === label} onClick={() => select({ name: label, mode })}>
                <span className="theme-sample" style={{ background: `linear-gradient(115deg, ${start}, ${end})` }}>
                  <i style={{ background: primary }} /><i style={{ background: accent }} />
                </span>
                {label}
                {name === label && <Check fontSize="small" />}
              </button>
            );
          })}
        </div>
        <small role="status">
          {status === "saving" && "Saving to your account..."}
          {status === "account" && "Synced across your devices"}
          {status === "failed" && (
            <button onClick={() => select({ name, mode })}>Could not sync. Try again</button>
          )}
        </small>
      </Dialog>
    </>
  );
}
