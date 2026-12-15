import { gql, useQuery } from "@apollo/client";
import { UserButton } from "@clerk/clerk-react";
import { Link } from "react-router-dom";

export const MY_DASHBOARD = gql`
  query MyDashboard {
    users(limit: 2) {
      user_id
      username
      display_name
      gifts: owner { id }
    }
  }
`;

export default function DashboardPage() {
  const { data, loading, error, refetch } = useQuery(MY_DASHBOARD, {
    fetchPolicy: "no-cache",
    notifyOnNetworkStatusChange: true,
  });
  const profile = data?.users?.length === 1 ? data.users[0] : null;
  return (
    <main style={{ maxWidth: 640, margin: "8vh auto", padding: 24, fontFamily: "system-ui" }}>
      <header style={{ display: "flex", justifyContent: "space-between" }}>
        <Link to="/">Presents</Link>
        <UserButton />
      </header>
      <h1>My dashboard</h1>
      {loading ? <p role="status">Loading your profile...</p> : error ? (
        <p role="alert">Could not load your profile from Hasura. {error.graphQLErrors?.[0]?.extensions?.code || "Check your session and connection."} {error.graphQLErrors?.[0]?.extensions?.hint}</p>
      ) : !profile ? (
        <p role="alert">{data?.users?.length ? "Multiple profiles found for this account." : "No profile linked to this account."}</p>
      ) : (
        <>
          <h2>{profile.display_name}</h2>
          <p>@{profile.username} &middot; {profile.gifts.length} gifts</p>
          <Link to={'/u/' + encodeURIComponent(profile.username)}>View public profile</Link>
        </>
      )}
      {!loading && <p><button onClick={() => refetch().catch(() => {})}>Refresh</button></p>}
    </main>
  );
}
