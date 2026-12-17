import Visible from "@mui/icons-material/VisibilityOutlined";
import Hidden from "@mui/icons-material/VisibilityOffOutlined";
import Edit from "@mui/icons-material/EditOutlined";
import HeaderTooltip from "./HeaderTooltip";
import React from "react";
import { motion } from "framer-motion";
import GiftImage from "./GiftImage";

const CategoryCard = React.forwardRef(({ category, items, onClick, edit }, ref) => {
  const visible = !items.some(item => item.category_hidden);
  const visibility = (visible ? "Hide " : "Show ") + category;
  return (
    <div className="category-tile">
      <motion.button type="button" className="category-card" ref={ref} onClick={onClick}
        whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }}>
        <GiftImage src={items.find(item => item.image_url)?.image_url} />
        <strong>{category}</strong>
        <span>{items.length} {items.length === 1 ? "item" : "items"}</span>
      </motion.button>
      {edit && <div className="category-actions">
        <HeaderTooltip title="Rename category">
          <button aria-label={"Rename " + category} onClick={() => edit("rename")}><Edit fontSize="small" /></button>
        </HeaderTooltip>
        <HeaderTooltip title={visibility}>
          <button aria-label={visibility} onClick={() => edit(visible ? "hide" : "show")}>
            {visible ? <Visible fontSize="small" /> : <Hidden fontSize="small" />}
          </button>
        </HeaderTooltip>
      </div>}
    </div>
  );
});
export default CategoryCard;
