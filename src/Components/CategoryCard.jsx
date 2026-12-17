import MoreVert from "@mui/icons-material/MoreVert";
import VisibilityOff from "@mui/icons-material/VisibilityOffOutlined";
import { Menu, MenuItem } from "@mui/material";
import React, { useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import GiftImage from "./GiftImage";

const CategoryCard = React.forwardRef(({ category, items, onClick, edit }, ref) => {
  const hidden = items.some(item => item.category_hidden);
  const [anchor, setAnchor] = useState(null);
  const [action, setAction] = useState(null);
  const id = useId();
  const trigger = useRef(null);

  function choose(next) {
    setAction(next);
    setAnchor(null);
  }

  return (
    <div className="category-tile">
      <motion.button type="button" className="category-card" ref={ref} onClick={onClick}
        whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }}>
        <GiftImage src={items.find(item => item.image_url)?.image_url} />
        <strong>{category}</strong>
        <span className="category-count">
          {items.length} {items.length === 1 ? "item" : "items"}
          {edit && hidden && <VisibilityOff className="category-hidden-icon" titleAccess="Hidden category" />}
        </span>
      </motion.button>
      {edit && <div className="category-actions">
        <button type="button" id={id} ref={trigger} aria-label={`Actions for ${category}`} aria-haspopup="menu"
          aria-expanded={Boolean(anchor)} aria-controls={anchor ? `${id}-menu` : undefined}
          onClick={event => setAnchor(event.currentTarget)}>
          <MoreVert fontSize="small" />
        </button>
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
          classes={{ paper: "gift-filter-menu category-actions-menu" }}
          slotProps={{ paper: { sx: { "--category-delete-color": theme => theme.palette.error.main } } }}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          MenuListProps={{ id: `${id}-menu`, "aria-labelledby": id }}
          TransitionProps={{ onExited: () => {
            if (action) edit(action, trigger.current);
            setAction(null);
          } }}>
          <MenuItem onClick={() => choose("rename")}>Rename category</MenuItem>
          <MenuItem onClick={() => choose(hidden ? "show" : "hide")}>{hidden ? "Show category" : "Hide category"}</MenuItem>
          <MenuItem className="delete-category-action" onClick={() => choose("delete")}>Delete category</MenuItem>
        </Menu>
      </div>}
    </div>
  );
});
export default CategoryCard;
