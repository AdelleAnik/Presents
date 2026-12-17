import { gql, useApolloClient, useMutation } from "@apollo/client";
import { Alert, Button, CircularProgress, Dialog, List, ListItem, ListItemButton } from "@mui/material";
import EditIcon from "@mui/icons-material/EditOutlined";
import { useCallback, useEffect, useRef, useState } from "react";
import AddItemForm from "./AddItemForm";
import { isPhoto, removePhoto } from "../utils/photos";
import { isCategoryWriteConflict } from "../utils/categoryWriteError";

export const CATEGORY_GIFTS = gql`
  query CategoryGifts($where: presents_bool_exp!) {
    users(limit: 2) {
      user_id
      gifts: owner(where: $where, order_by: {id: asc}, limit: 100) {
        id name category price description url image_url is_public
      }
    }
  }
`;

export const DELETE_CATEGORY_GIFTS = gql`
  mutation DeleteCategoryGifts($where: presents_bool_exp!) {
    delete_presents(where: $where) {
      affected_rows
      returning { id image_url }
    }
  }
`;

async function readCategory(client, ownerId, category) {
  if (!Number.isInteger(ownerId)) throw new Error("Expected a linked owner");
  const gifts = [];
  const where = { category: { _eq: category } };
  // Keep paging until Hasura returns no rows, even when a role has its own row limit.
  while (true) {
    const { data } = await client.query({ query: CATEGORY_GIFTS, variables: { where: { ...where } }, fetchPolicy: "no-cache" });
    const owner = data?.users?.[0];
    if (data?.users?.length !== 1 || owner.user_id !== ownerId || !Array.isArray(owner.gifts)) {
      throw new Error("Expected the current owner's gifts");
    }
    if (owner.gifts.length === 0) return gifts;
    gifts.push(...owner.gifts);
    where.id = { _gt: gifts.at(-1).id };
  }
}

export default function CategoryDeletion({ category, ownerId, presents, categories, getToken, close, refreshDashboard }) {
  const client = useApolloClient();
  const [removeCategory] = useMutation(DELETE_CATEGORY_GIFTS, { fetchPolicy: "no-cache", errorPolicy: "none" });
  const [gifts, setGifts] = useState(null);
  const [checking, setChecking] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [editing, setEditing] = useState(null);
  const submitting = useRef(false);
  const read = useCallback(() => readCategory(client, ownerId, category), [client, ownerId, category]);

  const load = useCallback(async () => {
    setChecking(true);
    setError("");
    try {
      const current = await read();
      setGifts(current);
      return current;
    } catch {
      setGifts(null);
      setError("Could not load gifts. Try again.");
      return null;
    } finally {
      setChecking(false);
    }
  }, [read]);

  useEffect(() => { void load(); }, [load]);

  async function refreshReview(message) {
    submitting.current = true;
    const remaining = await load();
    submitting.current = false;
    if (remaining?.length === 0) {
      close(true);
      void refreshDashboard(message ? `Gift updated. ${category} is now empty.` : `No gifts remain in ${category}.`);
    } else if (message) {
      void refreshDashboard(message);
    }
  }

  function dismiss() {
    if (submitting.current) return;
    close(gifts?.length === 0);
    if (gifts?.length === 0 && presents.some(gift => gift.category === category)) void refreshDashboard();
  }

  async function confirm() {
    if (submitting.current || checking || !gifts?.length) return;
    submitting.current = true;
    setDeleting(true);
    setError("");
    let refresh = false;
    let message;
    try {
      const current = await read();
      setGifts(current);
      if (current.length !== gifts.length || current.some((gift, index) => gift.id !== gifts[index].id)) {
        setError("The gift list changed. Review it before confirming again.");
        void refreshDashboard();
        return;
      }

      const ids = new Set(current.map(gift => gift.id));
      // The owner relationship scopes the confirmed IDs. Hasura's user DELETE rule
      // enforces ownership at write time, as it does for the single-gift mutation.
      const where = { category: { _eq: category }, id: { _in: [...ids] } };
      let deleted;
      try {
        const { data } = await removeCategory({ variables: { where } });
        deleted = data?.delete_presents;
        if (!Number.isInteger(deleted?.affected_rows) || !Array.isArray(deleted.returning)) {
          throw new Error("Missing deletion result");
        }
      } catch (err) {
        const issues = err.graphQLErrors?.length ? err.graphQLErrors : err.networkError?.result?.errors;
        const rejected = issues?.some(issue => ["validation-failed", "permission-error", "access-denied"].includes(issue.extensions?.code));
        setGifts(null);
        setError(isCategoryWriteConflict(err) ? "Your list is changing. Check the remaining gifts before trying again."
          : rejected ? "Hasura rejected the deletion request. Check access before trying again."
          : "Could not confirm the deletion result. Check the remaining gifts before trying again.");
        refresh = !rejected;
        return;
      }
      refresh = true;
      const returned = deleted.returning.filter(gift => ids.has(gift.id));
      const photos = new Set(returned.map(gift => gift.image_url).filter(isPhoto));
      const [remaining, cleanup] = await Promise.all([
        read().catch(() => null), Promise.all([...photos].map(photo => removePhoto(getToken, photo))),
      ]);
      const cleanupFailed = new Set(returned.map(gift => gift.id)).size !== deleted.affected_rows || cleanup.includes(false);
      const photoNotice = cleanupFailed ? " Some gift photos could not be cleaned up." : "";

      setGifts(remaining);
      const allConfirmedDeleted = deleted.affected_rows === current.length;
      if (allConfirmedDeleted && !remaining?.length) {
        const count = deleted.affected_rows;
        message = (remaining ? "Category and gifts deleted."
          : `${count} ${count === 1 ? "gift" : "gifts"} deleted. Could not check for remaining gifts.`) + photoNotice;
        close(true);
      } else {
        const next = remaining ? "Check the updated list." : "Could not check for remaining gifts.";
        setError(`${deleted.affected_rows} of ${current.length} confirmed gifts deleted. ${next}` + photoNotice);
      }
    } catch {
      setGifts(null);
      setError("Could not check the gifts. Try again.");
    } finally {
      submitting.current = false;
      setDeleting(false);
      if (refresh) void refreshDashboard(message);
    }
  }

  if (editing) {
    return <AddItemForm presents={presents} categories={categories} initialData={editing}
      onClose={() => {
        setEditing(null);
        if (!submitting.current) void refreshReview();
      }} onSuccess={refreshReview} />;
  }

  return (
    <Dialog open className="profile-dialog category-deletion" aria-labelledby="category-deletion-title"
      PaperProps={{ sx: theme => ({
        "--category-delete-background": theme.palette.error.main,
        "--category-delete-hover": theme.palette.error.dark,
        "--category-delete-text": theme.palette.error.contrastText,
      }) }}
      aria-describedby="category-deletion-details" onClose={dismiss}>
      <div className="editor">
        <h2 id="category-deletion-title">{review ? "Review gifts" : `Delete ${category}?`}</h2>
        <div className="profile-fields">
          <div id="category-deletion-details" className="category-deletion-details">
            {checking && <p className="category-check-status" role="status">
              <CircularProgress size={18} aria-hidden="true" /> Checking gifts…
            </p>}
            {!checking && gifts?.length === 0 && <p role="status">No gifts remain in this category.</p>}
            {!checking && Boolean(gifts?.length) && (review ? <p>Edit a gift to move it to another category.</p> : <>
              <p>This will permanently delete this category and its {gifts.length} {gifts.length === 1 ? "gift" : "gifts"}.</p>
              <p>Move gifts first if you want to keep them.</p>
            </>)}
          </div>
          {error && <Alert severity="warning" className="category-deletion-feedback">{error}</Alert>}
          {!checking && !gifts && <Button type="button" className="category-check-retry" disabled={deleting}
            onClick={review ? () => refreshReview() : load}>Check gifts again</Button>}
          {review && !checking && Boolean(gifts?.length) && <List disablePadding className="category-review-gifts">
            {gifts.map(gift => <ListItem key={gift.id} disablePadding>
              <ListItemButton component="button" type="button" aria-label={`Edit ${gift.name}`} onClick={() => setEditing(gift)}>
                <span>{gift.name}</span><EditIcon fontSize="small" />
              </ListItemButton>
            </ListItem>)}
          </List>}
        </div>
        <div className="actions">
          <button type="button" autoFocus disabled={deleting || (checking && submitting.current)} onClick={dismiss}>Cancel</button>
          {review ? <button type="button" onClick={() => setReview(false)}>Back to confirmation</button> : <>
            <button type="button" disabled={checking || deleting || !gifts?.length} onClick={() => setReview(true)}>Review gifts</button>
            <button type="button" className="confirm-category-deletion" disabled={checking || deleting || !gifts?.length}
              onClick={confirm}>{deleting ? "Deleting…" : "Delete category and gifts"}</button>
          </>}
        </div>
      </div>
    </Dialog>
  );
}
