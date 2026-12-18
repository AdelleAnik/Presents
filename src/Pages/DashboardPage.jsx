import Edit from "@mui/icons-material/EditOutlined";
import ShareProfile from "../Components/ShareProfile";
import ProfileNames, { generatedHandle } from "../Components/ProfileNames";
import ThemePicker from "../themes/ThemePicker";
import { useState } from "react";
import Homepage from "./Homepage";
import { gql, useMutation, useQuery } from "@apollo/client";
import { UserButton, useAuth } from "@clerk/clerk-react";
import BrandLink from "../Components/BrandLink";
import ProfileTools from "../Components/ProfileTools";
import ListLoader from "../Components/ListLoader";
import { publicProfilePath } from "../utils/publicProfilePath";

const dashboardQuery = includeVisibility => gql`
  query MyDashboard {
    users(limit: 2) {
      user_id
      username
      display_name
      avatar_url
      gifts: owner(order_by: {id: desc}) { id category name price description url image_url is_public ${includeVisibility ? "category_hidden" : ""} }
    }
  }
`;

export const MY_DASHBOARD = dashboardQuery(true);
export const LEGACY_DASHBOARD = dashboardQuery(false);

export const CREATE_PROFILE = gql`
  mutation CreateProfile($username: String!, $displayName: String!) {
    insert_users(objects: [{username: $username, display_name: $displayName}]) {
      affected_rows
    }
  }
`;

// Hasura supplies clerk_id from the session. Only publish confirmed names.
function FirstLogin({ refetch }) {
  const [create] = useMutation(CREATE_PROFILE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const displayName = fields.get("display_name").trim();
    const username = fields.get("username").trim().toLowerCase();
    if (!displayName) return setError("Enter a display name.");
    setSaving(true);
    setError("");
    let message = "Could not create your profile. Please try again.";
    try {
      await create({ variables: { username, displayName } });
    } catch (err) {
      if (err.graphQLErrors?.[0]?.extensions?.code === "constraint-violation") {
        message = "This username is taken. Try another.";
      }
    }
    // A concurrent tab may already have created this profile.
    try {
      const result = await refetch();
      if (!result.data?.users?.length) setError(message);
    } catch {
      setError("Could not check your profile. Please refresh.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="editor" onSubmit={submit}>
      <strong>Set up your public profile</strong>
      <ProfileNames />
      {error && <small role="alert">{error}</small>}
      <button className="primary" disabled={saving}>{saving ? "Saving..." : "Create my list"}</button>
    </form>
  );
}

export default function DashboardPage() {
  const [editing, setEditing] = useState(null);
  const { getToken } = useAuth();
  const [legacy, setLegacy] = useState(false);
  const { data, loading, error, refetch } = useQuery(legacy ? LEGACY_DASHBOARD : MY_DASHBOARD, {
    onError: err => {
      if (err.graphQLErrors?.some(issue => issue.extensions?.code === "validation-failed" &&
          issue.message.includes("category_hidden"))) setLegacy(true);
    },
    fetchPolicy: "no-cache",
    notifyOnNetworkStatusChange: false,
  });
  const profile = data?.users?.length === 1 ? data.users[0] : null;
  const publicPath = profile?.username && !generatedHandle(profile.username)
    ? publicProfilePath(profile.username) : null;
  return (
    <main className="shell">
      <header className="topbar">
        <BrandLink />
        <ThemePicker />
        {publicPath && <ShareProfile key={publicPath} path={publicPath} />}
        {profile ? (
          <UserButton key={profile.user_id}>
            <UserButton.MenuItems>
              <UserButton.Action label="Edit public profile" labelIcon={<Edit fontSize="small" />}
                onClick={() => setEditing(true)} />
              <UserButton.Action label="manageAccount" />
              <UserButton.Action label="signOut" />
            </UserButton.MenuItems>
          </UserButton>
        ) : <UserButton />}
      </header>
      {loading ? <ListLoader>Loading your wish list…</ListLoader> : error ? (
        <p role="alert">Could not load your profile from Hasura. {error.graphQLErrors?.[0]?.extensions?.code || "Check your session and connection."} {error.graphQLErrors?.[0]?.extensions?.hint}</p>
      ) : data?.users?.length === 0 ? (
        <FirstLogin refetch={refetch} />
      ) : !profile ? (
        <p role="alert">Multiple profiles found for this account.</p>
      ) : (
        <>
          <ProfileTools editing={editing ?? generatedHandle(profile.username)} onClose={() => setEditing(false)}
            publicPath={publicPath} key={profile.username} profile={profile} refetch={refetch} />
          <Homepage visibilityUnavailable={legacy} getToken={getToken} profile={profile} refetch={refetch} />
        </>
      )}
    </main>
  );
}
