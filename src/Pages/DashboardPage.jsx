import ThemePicker from "../themes/ThemePicker";
import { useEffect, useRef, useState } from "react";
import Homepage from "./Homepage";
import { gql, useMutation, useQuery } from "@apollo/client";
import { UserButton } from "@clerk/clerk-react";
import { Link } from "react-router-dom";
import ProfileTools from "../Components/ProfileTools";
import ListLoader from "../Components/ListLoader";

export const MY_DASHBOARD = gql`
  query MyDashboard {
    users(limit: 2) {
      user_id
      username
      display_name
      avatar_url
      gifts: owner(order_by: {id: desc}) { id category name price description url image_url is_public }
    }
  }
`;

export const CREATE_PROFILE = gql`
  mutation CreateProfile($username: String!) {
    insert_users(objects: [{username: $username, display_name: "Gift lover"}]) {
      affected_rows
    }
  }
`;

// The session preset supplies clerk_id. Never publish the Google identity by default.
function FirstLogin({ refetch }) {
  const [create] = useMutation(CREATE_PROFILE);
  const started = useRef(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    async function provision() {
      try {
        const bytes = crypto.getRandomValues(new Uint8Array(8));
        const username = "wish-" + Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
        await create({ variables: { username } });
      } catch {
        // Another tab may have created this account. Recheck before any retry.
      }
      const result = await refetch();
      if (!result.data?.users?.length) setFailed(true);
    }
    provision().catch(() => setFailed(true));
  }, [create, refetch]);
  return failed ? <p role="alert">Could not create your profile. Check the account permissions and reload to retry.</p>
    : <ListLoader>Creating your wish list…</ListLoader>;
}

export default function DashboardPage() {
  const { data, loading, error, refetch } = useQuery(MY_DASHBOARD, {
    fetchPolicy: "no-cache",
    notifyOnNetworkStatusChange: false,
  });
  const profile = data?.users?.length === 1 ? data.users[0] : null;
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" to="/">Presents</Link>
        <ThemePicker />
        <UserButton />
      </header>
      {loading ? <ListLoader>Loading your wish list…</ListLoader> : error ? (
        <p role="alert">Could not load your profile from Hasura. {error.graphQLErrors?.[0]?.extensions?.code || "Check your session and connection."} {error.graphQLErrors?.[0]?.extensions?.hint}</p>
      ) : data?.users?.length === 0 ? (
        <FirstLogin refetch={refetch} />
      ) : !profile ? (
        <p role="alert">Multiple profiles found for this account.</p>
      ) : (
        <>
          <ProfileTools key={profile.username} profile={profile} refetch={refetch} />
          <Homepage profile={profile} refetch={refetch} />
        </>
      )}
    </main>
  );
}
