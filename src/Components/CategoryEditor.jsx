import { useState } from "react";
import { gql, useMutation } from "@apollo/client";
import Dialog from "@mui/material/Dialog";

export const CHANGE_CATEGORY = gql`
  mutation ChangeCategory($where: presents_bool_exp!, $changes: presents_set_input!) {
    update_presents(where: $where, _set: $changes) { affected_rows }
  }
`;

function updateError(error) {
  const issue = error.graphQLErrors?.[0] ?? error.networkError?.result?.errors?.[0];
  const code = issue?.extensions?.code;
  const detail = [issue?.extensions?.path, issue?.message].join(" ");
  if (code === "validation-failed" && /\bcategory_hidden\b/.test(detail)) {
    return "Category visibility is unavailable. Check the user UPDATE permission for presents.category_hidden.";
  }
  if (code === "permission-error" || code === "access-denied") {
    return "Hasura denied the update. Check the user UPDATE rules for presents.";
  }
  if (code?.startsWith("jwt-")) return "Please sign in again and retry.";
  if (!issue && error.networkError) return "Could not reach Hasura. Check your connection and retry.";
  const field = detail.match(/\b(update_presents|presents_set_input|presents_bool_exp|category|id|_in)\b/)?.[0];
  const reason = [code, field].filter(Boolean).join(" / ");
  return reason ? "Category update failed: " + reason : "Could not update the category. Please try again.";
}

export default function CategoryEditor({ category, items, categories, close, saved, action }) {
  const rename = action === "rename";
  const show = action === "show";
  const title = rename ? "Rename category" : show ? "Show category?" : "Hide category?";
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
    const where = { category: { _eq: category }, id: { _in: items.map(item => item.id) } };
    const changes = rename ? { category: next } : { category_hidden: !show };
    try {
      const result = await change({ variables: { where, changes } });
      if (result.data?.update_presents?.affected_rows !== items.length) {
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
          </label> : <>
            <strong>{category}</strong>
            <span>{show
              ? "Only gifts marked public will appear on your public profile. Private gifts stay private."
              : "This category and its gifts will disappear from your public profile, including gifts you add later. Your individual gift settings will stay the same."}</span>
          </>}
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
