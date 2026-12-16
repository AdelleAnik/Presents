import { useState } from "react";
import Dialog from "@mui/material/Dialog";
import Tooltip from "@mui/material/Tooltip";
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
      <Tooltip
        title="Pick your colors ✨"
        describeChild
        arrow
        slotProps={{
          tooltip: { sx: {
            bgcolor: "var(--primary)", color: "var(--on-primary)",
            borderRadius: "16px", px: 1.75, py: 1, font: "600 .8rem system-ui",
          } },
          arrow: { sx: { color: "var(--primary)" } },
        }}
      >
        <button className="theme-trigger" aria-haspopup="dialog" aria-label="Themes" onClick={() => setOpen(true)}>
          <Palette fontSize="small" />
        </button>
      </Tooltip>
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
          {status === "browser" && "Saved on this browser"}
          {status === "memory" && "Only for this visit"}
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
