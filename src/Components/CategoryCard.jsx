import React from "react";
import { motion } from "framer-motion";
import GiftImage from "./GiftImage";

const CategoryCard = React.forwardRef(({ category, items, onClick }, ref) => (
  <motion.button type="button" className="category-card" ref={ref} onClick={onClick}
    whileHover={{ y: -4 }} whileTap={{ scale: 0.98 }}>
    <GiftImage src={items.find(item => item.image_url)?.image_url} />
    <strong>{category}</strong>
    <span>{items.length} {items.length === 1 ? "item" : "items"}</span>
  </motion.button>
));
export default CategoryCard;
