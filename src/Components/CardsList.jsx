import React from 'react';
import { motion } from 'framer-motion';
import Card from './Card';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.015,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};

const CardList = ({ items, onEdit, onDelete, highlightGiftId }) => {
  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="gift-grid"
    >
      {items.map((item) => (
        <motion.div
          key={item.id}
          variants={itemVariants}
        >
          <Card
            item={item}
            onEdit={onEdit}
            onDelete={onDelete}
            highlight={item.id === highlightGiftId}
          />
        </motion.div>
      ))}
    </motion.div>
  );
};

export default CardList;
