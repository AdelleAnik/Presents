import { useState } from "react";
import { Link } from "react-router-dom";
import { gql, useMutation } from "@apollo/client";

export const UPDATE_PROFILE = gql`
  mutation EditProfile($id: Int!, $changes: users_set_input!) {
    update_users(where: {user_id: {_eq: $id}}, _set: $changes) { affected_rows }
  }
`;

export default function ProfileTools({ profile, refetch }) {
  const [edit, setEdit] = useState(false);
  const [status, setStatus] = useState("");
  const [update, { loading }] = useMutation(UPDATE_PROFILE);
  const path = "/u/" + encodeURIComponent(profile.username);
  const link = window.location.origin + path;

  async function save(event) {
    event.preventDefault();
    if (loading) return;
    const fields = new FormData(event.currentTarget);
    const changes = {
      username: fields.get("username").trim().toLowerCase(),
      display_name: fields.get("display_name").trim(),
      avatar_url: fields.get("avatar_url").trim() || null,
    };
    if (!changes.display_name) return setStatus("Enter a display name.");
    setStatus("");
    try {
      const result = await update({ variables: { id: profile.user_id, changes } });
      if (result.data?.update_users?.affected_rows !== 1) return setStatus("Profile was not updated.");
    } catch (error) {
      return setStatus(error.graphQLErrors?.[0]?.extensions?.code === "constraint-violation"
        ? "This username is taken. Try another." : "Could not update your profile.");
    }
    setEdit(false);
    setStatus("Profile saved.");
    await refetch().catch(() => setStatus("Saved. Reload to see your changes."));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Link copied!");
    } catch {
      setStatus(link);
    }
  }

  return (
    <section className="tools">
      {profile.avatar_url && <img className="avatar" src={profile.avatar_url} referrerPolicy="no-referrer" alt="" />}
      <p>@{profile.username} · {profile.gifts.length} gifts</p>
      <nav className="actions">
        <Link to={path}>View public profile</Link>
        <button onClick={copy}>Copy link</button>
        <button onClick={() => { setEdit(!edit); setStatus(""); }}>{edit ? "Cancel" : "Edit profile"}</button>
        <button onClick={() => refetch().catch(() => setStatus("Could not refresh."))}>Refresh</button>
      </nav>
      {edit && <form className="editor" onSubmit={save}>
        <strong>Edit public profile</strong>
        <label>Display name<input required name="display_name" maxLength={60} defaultValue={profile.display_name} /></label>
        <label>Username<input required name="username" pattern="[a-zA-Z0-9_\-]{1,40}" title="Letters, numbers, underscores or hyphens" defaultValue={profile.username} /></label>
        <small>Changing your username changes your public link.</small>
        <label>Photo URL<input type="url" name="avatar_url" pattern="https://.+" placeholder="https://" defaultValue={profile.avatar_url || ""} /></label>
        <button className="primary" disabled={loading}>Save profile</button>
      </form>}
      {status === "Link copied!" && ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
        <small>This local link only works on this computer.</small>}
      <p role="status">{status}</p>
    </section>
  );
}
