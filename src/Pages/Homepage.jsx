import CategoryEditor from "../Components/CategoryEditor";
import CategoryDeletion from "../Components/CategoryDeletion";
import HeaderTooltip from "../Components/HeaderTooltip";
import Filter from "@mui/icons-material/TuneRounded";
import Sort from "@mui/icons-material/SwapVertRounded";
import List from "@mui/icons-material/FormatListBulletedRounded";
import Grid from "@mui/icons-material/GridViewRounded";
import { GiftPhotos } from "../Components/GiftImage";
import { removePhoto } from '../utils/photos';
import { isCategoryWriteConflict } from '../utils/categoryWriteError';
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import React, { useEffect, useRef, useState } from "react";
import './Homepage.css';
import CardList from "../Components/CardsList";
import CategoryCard from "../Components/CategoryCard";
import AddItemForm from "../Components/AddItemForm";
import { gql, useMutation } from '@apollo/client';
import { Fab, Select, MenuItem, Snackbar, useMediaQuery } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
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


function GiftFilter({ label, value, onChange, options, icon, active }) {
  return (
    <HeaderTooltip title={label + " - " + options[value]}>
      <Select className={active ? "gift-filter active" : "gift-filter"} variant="standard" disableUnderline
        IconComponent={() => null} renderValue={() => icon}
        inputProps={{ "aria-label": label }} value={value}
        onChange={event => onChange(event.target.value)}
        MenuProps={{
          classes: { paper: "gift-filter-menu" },
          anchorOrigin: { vertical: "bottom", horizontal: "left" },
          transformOrigin: { vertical: "top", horizontal: "left" },
        }}>
        {Object.entries(options).map(([key, text]) =>
          <MenuItem key={key} value={key}>{text}</MenuItem>
        )}
      </Select>
    </HeaderTooltip>
  );
}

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

function Homepage(props) {
  const [listView, setListView] = useState(false);
  const [params, setParams] = useSearchParams();
  const { state, key } = useLocation();
  const navigate = useNavigate();
  const selectedCategory = params.get("category");

  function openCategory(category, giftId = null) {
    const next = new URLSearchParams(params);
    next.set("category", category);
    setParams(next, { state: { fromCategories: true, giftId } });
  }

  function backToCategories() {
    if (state?.fromCategories) {
      navigate(-1);
      return;
    }
    // An external link has no list entry to go back to.
    const next = new URLSearchParams(params);
    next.delete("category");
    setParams(next, { replace: true });
  }

  return (
    <GiftPhotos key={props.profile.user_id ?? props.profile.username}>
      <GiftList key={key} listView={listView} toggleView={() => setListView(current => !current)} {...props} selectedCategory={selectedCategory}
        openCategory={openCategory} backToCategories={backToCategories} initialHighlight={state?.giftId} />
    </GiftPhotos>
  );
}

function GiftList({ visibilityUnavailable, listView, toggleView, getToken, profile, refetch, readOnly = false, selectedCategory, openCategory, backToCategories, initialHighlight }) {
  const presents = profile.gifts;
  const compact = useMediaQuery("(max-width: 520px)");
  const [notice, setNotice] = useState("");
  const [categoryEdit, setCategoryEdit] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [flyCard, setFlyCard] = useState(null); // { from, to, category, id }
  const [editingItem, setEditingItem] = useState(null);
  const [deletePresent] = useMutation(DELETE_PRESENT);
  const [highlightGiftId, setHighlightGiftId] = useState(initialHighlight ?? null);
  const [search, setSearch] = useState("");
  const [visibility, setVisibility] = useState("all");
  const [order, setOrder] = useState("default");

  const categoryRefs = useRef(Object.create(null));
  const wishlist = useRef(null);

  useEffect(() => {
    if (readOnly) return;
    const key = 'seenWelcome:' + profile.user_id;
    const seenWelcome = localStorage.getItem(key);
    if (!seenWelcome) {
      localStorage.setItem(key, 'true');
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.3 }
      });
    }
  }, [profile.user_id, readOnly]);

  const groupedPresents = groupByCategory(presents);
  const query = search.trim().toLowerCase();
  const filtering = query || visibility !== "all" || order !== "default";
  const results = presents.filter(gift =>
    (selectedCategory === null || gift.category === selectedCategory) &&
    (visibility === "all" || Boolean(gift.is_public && !gift.category_hidden) === (visibility === "public")) &&
    [gift.name, gift.category, gift.description].some(value => value?.toLowerCase().includes(query))
  );
  if (order !== "default") {
    const price = gift => parseFloat(String(gift.price).replace(/[^0-9.]/g, ""));
    results.sort((a, b) => {
      const x = price(a), y = price(b);
      if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) - Number.isNaN(y);
      return order === "low" ? x - y : y - x;
    });
  }

  function reset() {
    setSearch("");
    setVisibility("all");
    setOrder("default");
    setHighlightGiftId(null);
  }

  const handleDelete = async (item) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete "${item.name}"?`);
    if (!confirmDelete) return;

    try {
      const result = await deletePresent({ variables: { id: item.id } });
      if (!result.data?.delete_presents_by_pk) throw new Error("Gift not deleted");
      void removePhoto(getToken, item.image_url);
      await refetch();
      setNotice("Gift deleted.");
    } catch (err) {
      if (isCategoryWriteConflict(err)) {
        setNotice("Your list is changing. Please try deleting again.");
        return;
      }
      console.error("Failed to delete:", err);
      alert("Something went wrong while deleting.");
    }
  };

  const goToGift = gift => openCategory(gift.category, gift.id);

  async function refreshDashboard(message) {
    try {
      await refetch();
      if (message) setNotice(message);
    } catch {
      setNotice(message ? `${message} Please reload to see the latest changes.` : "Please reload to see the latest changes.");
    }
  }

  function closeCategoryDeletion(deleted) {
    const trigger = categoryEdit.trigger;
    setCategoryEdit(null);
    requestAnimationFrame(() => {
      const target = !deleted && trigger?.isConnected ? trigger : wishlist.current;
      target?.focus();
    });
  }

  return (
    <div>
      {!readOnly && categoryEdit?.action === "delete" && (
        <CategoryDeletion category={categoryEdit.category} ownerId={profile.user_id} presents={presents}
          categories={groupedPresents.map(([name]) => name)} getToken={getToken}
          close={closeCategoryDeletion} refreshDashboard={refreshDashboard} />
      )}
      {!readOnly && categoryEdit && categoryEdit.action !== "delete" && (
        <CategoryEditor {...categoryEdit} categories={groupedPresents.map(([name]) => name)}
          close={() => setCategoryEdit(null)}
          saved={message => {
            setCategoryEdit(null);
            void refreshDashboard(message);
          }} />
      )}
      {!readOnly && showForm && (
        <AddItemForm
          presents={presents}
          onClose={() => {
            setShowForm(false);
            setEditingItem(null);
          }}
          categories={groupedPresents.map(([name]) => name)}
          defaultCategory={selectedCategory}
          onSuccess={message => {
            if (message) setNotice(message);
            return refetch().catch(() => setNotice("Please refresh your list."));
          }}
          initialData={editingItem} // ✨ pass the data here
          categoryRefs={categoryRefs}
          setFlyCard={setFlyCard}
        />
      )}
      <section ref={wishlist} tabIndex={-1} className={listView ? "wishlist list-view" : "wishlist"}>
        {readOnly && <h1>🎁 {profile.display_name.trim().split(/\s+/)[0]}’s wishlist</h1>}
        {presents.length > 0 && <div className="filters">
          <label><SearchIcon aria-hidden="true" />
            <input type="search" aria-label="Search gifts" placeholder={compact ? "Search gifts" : "Search gifts or categories"}
              value={search} onChange={e => setSearch(e.target.value)} />
          </label>
          {!readOnly && <GiftFilter label="Visibility" icon={<Filter />} active={visibility !== "all"} value={visibility} onChange={setVisibility}
            options={{ all: "All gifts", public: "Public", private: "Private" }} />}
          <GiftFilter label="Sort by price" icon={<Sort />} active={order !== "default"} value={order} onChange={setOrder}
            options={{ default: "Sort by price", low: "Low to high", high: "High to low" }} />
          <HeaderTooltip title={listView ? "Grid view" : "List view"}>
            <button className="gift-filter" aria-label={listView ? "Grid view" : "List view"} onClick={toggleView}>
              {listView ? <Grid /> : <List />}
            </button>
          </HeaderTooltip>
        </div>}
        {selectedCategory === null && !filtering ? (
          <div className="categories">
            {groupedPresents.map(([category, items]) => (
              <CategoryCard key={category} ref={el => { categoryRefs.current[category] = el; }}
                category={category} items={items} onClick={() => openCategory(category)}
                edit={readOnly ? undefined : (action, trigger) => {
                  if ((action === "hide" || action === "show") && visibilityUnavailable) {
                    setNotice("Category visibility is not available yet.");
                    return;
                  }
                  setCategoryEdit({ category, action, trigger });
                }} />
            ))}
          </div>
        ) : (
          <>
            <div className="result-bar">
              <button onClick={selectedCategory === null ? reset : backToCategories}>← Categories</button>
              <strong aria-live="polite">{selectedCategory || "Results"} · {results.length}</strong>
              {filtering && <button onClick={reset}>Clear filters</button>}
            </div>
            {results.length > 0 ? (
              <CardList items={results} onDelete={readOnly ? undefined : handleDelete}
                onEdit={readOnly ? undefined : item => { setEditingItem(item); setShowForm(true); }}
                highlightGiftId={highlightGiftId} />
            ) : <p>{filtering ? "No matches. Try a different search or clear your filters." : "This category is empty."}</p>}
          </>
        )}
        {!presents.length && (readOnly ? <p>No public gifts yet</p> :
          <button className="primary" onClick={() => setShowForm(true)}>Add your first gift</button>)}
      </section>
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
            backgroundColor: 'var(--accent)',
            color: 'var(--on-accent)',
            boxShadow: '0 4px 12px rgba(240, 98, 146, 0.4)', // soft pink shadow
            '&:hover': {
              backgroundColor: 'var(--accent-hover)',
              boxShadow: '0 6px 14px rgba(240, 98, 146, 0.6)', // glow on hover
            }
          }}
        >
          +
        </Fab>
      </motion.div>}
      <Snackbar open={Boolean(notice)} message={notice} autoHideDuration={2600}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        ContentProps={{ sx: { bgcolor: "var(--primary)", color: "var(--on-primary)", borderRadius: "24px", justifyContent: "center" } }}
        sx={{ bottom: "92px" }} onClose={() => setNotice("")} />
      <FlyingCard flyCard={flyCard} onComplete={() => setFlyCard(null)} />
      {selectedCategory === null && !filtering && presents.length > 0 && (
        <GiftSpinner presents={presents} goToGift={goToGift} />
      )}



    </div>
  );
}

export default Homepage;
