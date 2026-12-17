import { useState } from "react";
import { gql, useMutation } from "@apollo/client";
import Dialog from "@mui/material/Dialog";
import { isCategoryWriteConflict } from "../utils/categoryWriteError";

export const CHANGE_CATEGORY = gql`
  mutation ChangeCategory($category: String!, $action: String!, $newName: String) {
    change_present_category(args: {
      category_name: $category, action_name: $action, new_name: $newName
    }) { id }
  }
`;

function updateError(error) {
  const issue = error.graphQLErrors?.[0] ?? error.networkError?.result?.errors?.[0];
  const code = issue?.extensions?.code;
  if (isCategoryWriteConflict(error)) return "Your list is changing. Please try again.";
  if (/\bpresents_category_exists\b/.test(issue?.message)) return "That category already exists. Try another name.";
  if (code === "validation-failed") return "Category changes are unavailable. Refresh and try again.";
  if (code === "permission-error" || code === "access-denied") {
    return "You do not have access to change this category.";
  }
  if (code?.startsWith("jwt-")) return "Please sign in again and retry.";
  if (!issue && error.networkError) return "Could not reach Hasura. Check your connection and retry.";
  return "Could not confirm the category change. Refresh your list before trying again.";
}

export default function CategoryEditor({ category, categories, close, saved, action }) {
  const rename = action === "rename";
  const show = action === "show";
  const title = rename ? "Rename category" : `${show ? "Show" : "Hide"} ${category}?`;
  const [name, setName] = useState(category);
  const [error, setError] = useState("");
  const [change, { loading }] = useMutation(CHANGE_CATEGORY);

  async function submit(event) {
    event.preventDefault();
    if (loading) return;
    const next = name.trim();
    if (rename && !/[^\s\u200b\x00-\x1f\x7f]/.test(next)) return setError("Enter a category name.");
    if (rename && categories.some(other => other !== category && other.trim().toLowerCase() === next.toLowerCase())) {
      return setError("That category already exists. Try another name.");
    }
    setError("");
    try {
      const result = await change({ variables: { category, action, newName: rename ? next : null } });
      const changed = result.data?.change_present_category;
      if (!Array.isArray(changed)) throw new Error("Missing category mutation result");
      if (!changed.length) {
        return saved("Your list changed. Please check the category.");
      }
      saved(rename ? "Category renamed." : show ? "Public profile updated." : "Category hidden.");
    } catch (error) {
      setError(updateError(error));
    }
  }

  return (
    <Dialog open className="profile-dialog" aria-labelledby="category-title" onClose={loading ? undefined : close}>
      <form className="editor" onSubmit={submit}>
        <h2 id="category-title">{title}</h2>
        <div className="profile-fields">
          {rename ? <label>Category name
            <input autoFocus value={name} onChange={event => { setName(event.target.value); setError(""); }} />
          </label> : <span>{show
            ? "Public gifts in this category will be visible on your profile again. Private gifts remain private."
            : "All gifts in this category, including future additions, will be hidden from your public profile."}</span>}
          {error && <small role="alert">{error}</small>}
        </div>
        <div className="actions">
          <button type="button" disabled={loading} onClick={close}>Cancel</button>
          <button type="submit" disabled={loading || (rename && name.trim() === category)}>
            {rename ? "Save" : show ? "Show category" : "Hide category"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
