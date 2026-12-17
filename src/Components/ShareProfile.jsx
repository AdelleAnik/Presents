import { useState } from "react";
import { Menu, MenuItem, Snackbar } from "@mui/material";
import HeaderTooltip from "./HeaderTooltip";
import Share from "@mui/icons-material/ShareRounded";
import Copy from "@mui/icons-material/ContentCopyRounded";
import WhatsApp from "@mui/icons-material/WhatsApp";

export default function ShareProfile({ path }) {
  const [anchor, setAnchor] = useState(null);
  const [message, setMessage] = useState("");
  const link = window.location.origin + path;
  const close = () => setAnchor(null);

  async function copy() {
    close();
    try {
      await navigator.clipboard.writeText(link);
      setMessage(["localhost", "127.0.0.1"].includes(window.location.hostname)
        ? "Link copied! This local link only works on this computer."
        : "Link copied!");
    } catch {
      setMessage(link);
    }
  }

  return (
    <>
      <HeaderTooltip title="Share your wish list">
        <button className="theme-trigger" aria-label="Share public profile"
          aria-haspopup="menu" aria-expanded={Boolean(anchor)}
          onClick={event => setAnchor(event.currentTarget)}>
          <Share fontSize="small" />
        </button>
      </HeaderTooltip>
      <Menu open={Boolean(anchor)} anchorEl={anchor} onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        MenuListProps={{ "aria-label": "Share public profile" }}
        sx={{ "& .MuiPaper-root": {
          mt: 1, px: 1, borderRadius: "18px", bgcolor: "var(--surface)", color: "var(--text)",
          boxShadow: "0 8px 30px #220b3826",
        }, "& .MuiMenuItem-root": {
          minHeight: 44, gap: 1.5, borderRadius: "12px", font: "600 .95rem system-ui",
          "& svg": { color: "var(--primary)" },
          "&:hover, &.Mui-focusVisible": { bgcolor: "var(--icon-hover)" },
        } }}>
        <MenuItem onClick={copy}><Copy fontSize="small" />Copy link</MenuItem>
        <MenuItem component="a" href={"https://wa.me/?text=" + encodeURIComponent(link)}
          target="_blank" rel="noopener noreferrer" onClick={close}>
          <WhatsApp fontSize="small" />WhatsApp
        </MenuItem>
      </Menu>
      <Snackbar open={Boolean(message)} message={message}
        autoHideDuration={message === link ? null : 4500}
        onClose={() => setMessage("")}
        ContentProps={{ sx: { overflowWrap: "anywhere", userSelect: "text" } }} />
    </>
  );
}
