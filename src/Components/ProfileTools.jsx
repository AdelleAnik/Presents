import ProfileNames, { generatedHandle, handle, profileLabel } from "./ProfileNames";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { gql, useMutation } from "@apollo/client";

export const UPDATE_PROFILE = gql`
  mutation EditProfile($id: Int!, $changes: users_set_input!) {
    update_users(where: {user_id: {_eq: $id}}, _set: $changes) { affected_rows }
  }
`;

// Only rename the original placeholder. Another tab may have edited it meanwhile.
export const CLAIM_HANDLE = gql`
  mutation ClaimHandle($id: Int!, $previous: String!, $username: String!) {
    update_users(where: {user_id: {_eq: $id}, username: {_eq: $previous}}, _set: {username: $username}) {
      affected_rows
    }
  }
`;

function useLegacyHandle(profile, refetch) {
  const [claim] = useMutation(CLAIM_HANDLE);
  const started = useRef(false);
  const { username, user_id, display_name } = profile;
  const base = generatedHandle(username) && display_name !== "Gift lover" ? handle(display_name) : "";
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!base || started.current) return;
    started.current = true;
    async function migrate() {
      for (let attempt = 1; attempt <= 5; attempt++) {
        const suffix = attempt === 1 ? "" : String(attempt);
        const candidate = base.slice(0, 40 - suffix.length) + suffix;
        try {
          await claim({ variables: { id: user_id, previous: username, username: candidate } });
        } catch (error) {
          if (error.graphQLErrors?.[0]?.extensions?.code === "constraint-violation") continue;
          throw error;
        }
        const result = await refetch();
        if (result.data?.users?.[0]?.username === username) setFailed(true);
        return;
      }
      setFailed(true);
    }
    migrate().catch(() => setFailed(true));
  }, [base, user_id, username, claim, refetch]);

  return { pending: Boolean(base) && !failed, failed };
}

export default function ProfileTools({ profile, refetch }) {
  const { pending, failed } = useLegacyHandle(profile, refetch);
  const [edit, setEdit] = useState(generatedHandle(profile.username));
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

  if (pending) return <p role="status">Setting up your public link...</p>;

  return (
    <section className="tools">
      {profile.avatar_url && <img className="avatar" src={profile.avatar_url} referrerPolicy="no-referrer" alt="" />}
      <p>{profileLabel(profile)} · {profile.gifts.length} gifts</p>
      <nav className="actions">
        {!generatedHandle(profile.username) && <>
          <Link to={path}>View public profile</Link>
          <button onClick={copy}>Copy link</button>
        </>}
        <button onClick={() => { setEdit(!edit); setStatus(""); }}>{edit ? "Cancel" : "Edit profile"}</button>
        <button onClick={() => refetch().catch(() => setStatus("Could not refresh."))}>Refresh</button>
      </nav>
      {failed && <p role="alert">Choose a username to finish setting up your public link.</p>}
      {edit && <form className="editor" onSubmit={save}>
        <strong>Edit public profile</strong>
        <ProfileNames profile={profile} />
        <label>Photo URL<input type="url" name="avatar_url" pattern="https://.+" placeholder="https://" defaultValue={profile.avatar_url || ""} /></label>
        <button className="primary" disabled={loading}>Save profile</button>
      </form>}
      {status === "Link copied!" && ["localhost", "127.0.0.1"].includes(window.location.hostname) &&
        <small>This local link only works on this computer.</small>}
      <p role="status">{status}</p>
    </section>
  );
}
