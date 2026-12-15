import React, { useEffect, useRef, useState } from "react";
import './Homepage.css';
import CardList from "../Components/CardsList";
import CategoryCard from "../Components/CategoryCard";
import AddItemForm from "../Components/AddItemForm";
import { gql, useMutation } from '@apollo/client';
import { Button, Typography, Fab, Box } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { motion } from 'framer-motion';
import confetti from "canvas-confetti";
import FlyingCard from "../Animations/FlyingCard";
import GiftSpinner from "../Animations/GiftSpinner";


export const DELETE_PRESENT = gql`
  mutation DeletePresent($id: Int!) {
    delete_presents_by_pk(id: $id) {
      id
    }
  }
`;


function groupByCategory(items) {
  return Array.from(
    items.reduce((acc, item) => {
      if (!acc.has(item.category)) {
        acc.set(item.category, []);
      }
      acc.get(item.category).push(item);
      return acc;
    }, new Map())
  );
}

function Homepage({ profile, refetch, readOnly = false }) {
  const presents = profile.gifts;
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const [flyCard, setFlyCard] = useState(null); // { from, to, category, id }
  const [editingItem, setEditingItem] = useState(null);
  const [deletePresent] = useMutation(DELETE_PRESENT);
  const [highlightGiftId, setHighlightGiftId] = useState(null);
  const [showWheel, setShowWheel] = useState(true);

  const categoryRefs = useRef(Object.create(null));

  useEffect(() => {
    if (readOnly) return;
    const key = 'seenWelcome:' + profile.user_id;
    const seenWelcome = localStorage.getItem(key);
    if (!seenWelcome) {
      setShowWelcome(true);
      localStorage.setItem(key, 'true');
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.3 }
      });
    }
  }, [profile.user_id, readOnly]);

  const groupedPresents = groupByCategory(presents);
  const handleDelete = async (item) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete "${item.name}"?`);
    if (!confirmDelete) return;

    try {
      const result = await deletePresent({ variables: { id: item.id } });
      if (!result.data?.delete_presents_by_pk) throw new Error("Gift not deleted");
      await refetch(); // refresh list
    } catch (err) {
      console.error("Failed to delete:", err);
      alert("Something went wrong while deleting.");
    }
  };

  const goToGift = (gift) => {
    setShowWheel(false);
    setSelectedCategory(gift.category);
    setHighlightGiftId(gift.id);
  };


  return (
    <div>
      {/* <div className="sparkle-background" /> */}
      {!readOnly && showForm && (
        <AddItemForm
          onClose={() => {
            setShowForm(false);
            setEditingItem(null);
          }}
          categories={groupedPresents.map(([name]) => name)}
          defaultCategory={selectedCategory}
          onSuccess={() => refetch().catch(() => alert('Please refresh your list.'))}
          initialData={editingItem} // ✨ pass the data here
          categoryRefs={categoryRefs}
          setFlyCard={setFlyCard}
        />
      )}
      {showWelcome && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
          style={{ textAlign: 'center', marginBottom: '20px' }}
        >
          <Typography variant="h4" color="primary" fontWeight="bold">
            Hi {profile.display_name} 👋
          </Typography>
          <Typography variant="subtitle1" color="textSecondary">
            Ready to make someone smile today?
          </Typography>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.6 }}
      >
        <Typography variant="h3" align="center" sx={{ fontWeight: 'bold', color: 'purple' }}>
          🎁 Gifts for {profile.display_name}
        </Typography>
        <Typography variant="subtitle1" align="center" color="text.secondary" gutterBottom>
          {readOnly ? (presents.length ? 'Choose a category or spin for inspiration' : 'No public gifts yet') :
            (presents.length ? 'Your magical wish list space ✨' : 'Tap + to add your first gift')}
        </Typography>
      </motion.div>
      {!selectedCategory ? (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '11px',
            maxWidth: '1000px',
            margin: '20px auto',
            padding: '0 20px',
          }}
        >
          {groupedPresents.map(([category, items]) => (
            <CategoryCard
              key={category}
              ref={(el) => categoryRefs.current[category] = el}
              category={category}
              itemCount={items.length}
              onClick={() => {
                setSelectedCategory(category);
                setHighlightGiftId(null);
                setShowWheel(false);
              }}
            />
          ))}
        </div>

      ) : (
        <div>
          <Typography
            variant="h4"
            align="center"
            sx={{
              fontWeight: 'bold',
              color: '#5e35b1',
              mt: 4,
              mb: 2,
              textShadow: '0 1px 4px rgba(94, 53, 177, 0.3)',
              letterSpacing: '0.5px',
            }}
          >
            ✨ {selectedCategory} ✨
          </Typography>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => {
              setSelectedCategory(null);
              setShowWheel(true);
              setHighlightGiftId(null); // optional cleanup
            }}
            sx={{
              margin: '20px',
              padding: '8px 20px',
              borderRadius: '30px',
              fontWeight: 'bold',
              textTransform: 'none',
              background: 'linear-gradient(90deg, #ff8a9d, #ffb1e6)',
              color: 'white',
              boxShadow: '0 4px 14px rgba(255, 105, 180, 0.4)',
              '&:hover': {
                background: 'linear-gradient(90deg, #ff6f91, #ffa3d7)',
              }
            }}
          >
            Back to Categories
          </Button>


          {(() => {
            const selectedGroup = groupedPresents.find(([category]) => category === selectedCategory);
            const selectedItems = selectedGroup ? selectedGroup[1] : [];

            return selectedItems.length > 0 ? (
              <CardList items={selectedItems} onDelete={readOnly ? undefined : handleDelete} onEdit={readOnly ? undefined : (item) => {
                setEditingItem(item);
                setShowForm(true);
              }} highlightGiftId={highlightGiftId} />
            ) : readOnly ? null : (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
              >
                <Box
                  sx={{
                    textAlign: 'center',
                    py: 6,
                    px: 2,
                    borderRadius: '16px',
                    background: 'linear-gradient(135deg, #fff8fb, #f2f7ff)',
                    maxWidth: 500,
                    margin: 'auto',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
                  }}
                >
                  <Typography variant="h5" fontWeight="bold" gutterBottom color="secondary">
                    🪄 This category is empty...
                  </Typography>
                  <Typography variant="body1" color="text.secondary" gutterBottom>
                    Why not add something magical? ✨
                  </Typography>
                  <Button
                    variant="contained"
                    sx={{
                      mt: 2,
                      borderRadius: '999px',
                      backgroundColor: '#f06292',
                      textTransform: 'none',
                      px: 4,
                      py: 1,
                      fontWeight: 'bold',
                      '&:hover': {
                        backgroundColor: '#ec407a',
                      },
                    }}
                    onClick={() => setShowForm(true)}
                  >
                    + Add a Gift
                  </Button>
                </Box>
              </motion.div>
            );
          })()}

        </div>
      )}
      {!readOnly && <motion.div
        animate={{
          scale: [1, 1.1, 1], // pulse only, no boxShadow here
        }}
        transition={{
          repeat: Infinity,
          duration: 2,
          ease: 'easeInOut'
        }}
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          zIndex: 10
        }}
      >
        <Fab aria-label="Add gift"
          onClick={() => setShowForm(true)}
          sx={{
            backgroundColor: '#f06292',
            color: '#fff',
            boxShadow: '0 4px 12px rgba(240, 98, 146, 0.4)', // soft pink shadow
            '&:hover': {
              backgroundColor: '#ec407a',
              boxShadow: '0 6px 14px rgba(240, 98, 146, 0.6)', // glow on hover
            }
          }}
        >
          +
        </Fab>
      </motion.div>}
      <FlyingCard flyCard={flyCard} onComplete={() => setFlyCard(null)} />
      {showWheel && presents.length > 0 && (
        <GiftSpinner presents={presents} goToGift={goToGift} />
      )}



    </div>
  );
}

export default Homepage;
