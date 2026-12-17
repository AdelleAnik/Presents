import Tooltip from "@mui/material/Tooltip";

export default function HeaderTooltip({ title, children }) {
  return (
    <Tooltip title={title} describeChild arrow
      slotProps={{
        tooltip: { sx: {
          bgcolor: "var(--primary)", color: "var(--on-primary)",
          borderRadius: "16px", px: 1.75, py: 1, font: "600 .8rem system-ui",
        } },
        arrow: { sx: { color: "var(--primary)" } },
      }}
    >
      {children}
    </Tooltip>
  );
}
