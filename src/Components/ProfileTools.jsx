import OpenInNew from "@mui/icons-material/OpenInNewRounded";
import HeaderTooltip from "./HeaderTooltip";
import Dialog from "@mui/material/Dialog";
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

export default function ProfileTools({ profile, refetch, publicPath, editing, onClose }) {
  const { pending, failed } = useLegacyHandle(profile, refetch);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [update, { loading }] = useMutation(UPDATE_PROFILE);

  function closeEditor() {
    if (loading) return;
    setError("");
    setStatus("");
    onClose();
  }

  async function save(event) {
    event.preventDefault();
    if (loading) return;
    const fields = new FormData(event.currentTarget);
    const changes = {
      username: fields.get("username").trim().toLowerCase(),
      display_name: fields.get("display_name").trim(),
    };
    if (!changes.display_name) return setError("Enter a display name.");
    setError("");
    try {
      const result = await update({ variables: { id: profile.user_id, changes } });
      if (result.data?.update_users?.affected_rows !== 1) return setError("Profile was not updated.");
    } catch (error) {
      return setError(error.graphQLErrors?.[0]?.extensions?.code === "constraint-violation"
        ? "This username is taken. Try another." : "Could not update your profile.");
    }
    onClose();
    setStatus("Profile saved.");
    await refetch().catch(() => setStatus("Saved. Reload to see your changes."));
  }

  if (pending) return <p role="status">Setting up your public link...</p>;

  return (
    <section className="tools profile-tools">
      {publicPath ? (
        <HeaderTooltip title="View public profile">
          <Link className="public-handle" to={publicPath}>
            {profileLabel(profile)} <OpenInNew sx={{ fontSize: 16 }} />
          </Link>
        </HeaderTooltip>
      ) : <p className="public-handle">{profileLabel(profile)}</p>}
      {profile.avatar_url && <img className="avatar" src={profile.avatar_url} referrerPolicy="no-referrer" alt="" />}
      {failed && <p role="alert">Choose a username to finish setting up your public link.</p>}
      {editing && (
        <Dialog open aria-labelledby="profile-title" className="profile-dialog"
          onClose={closeEditor}>
          <form className="editor" onSubmit={save}>
            <h2 id="profile-title">Edit public profile</h2>
            <div className="profile-fields">
              <ProfileNames profile={profile} />
              {error && <small role="alert">{error}</small>}
            </div>
            <div className="actions">
              <button type="button" disabled={loading} onClick={closeEditor}>Cancel</button>
              <button type="submit" disabled={loading}>Save profile</button>
            </div>
          </form>
        </Dialog>
      )}
      {!editing && status && <p role="status">{status}</p>}
    </section>
  );
}
