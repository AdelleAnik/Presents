import Homepage from "./Homepage";
import { gql, useQuery } from "@apollo/client";
import { UserButton } from "@clerk/clerk-react";
import { Link } from "react-router-dom";

export const MY_DASHBOARD = gql`
  query MyDashboard {
    users(limit: 2) {
      user_id
      username
      display_name
      gifts: owner(order_by: {id: desc}) { id category name price description url image_url is_public }
    }
  }
`;

export default function DashboardPage() {
  const { data, loading, error, refetch } = useQuery(MY_DASHBOARD, {
    fetchPolicy: "no-cache",
    notifyOnNetworkStatusChange: false,
  });
  const profile = data?.users?.length === 1 ? data.users[0] : null;
  return (
    <main style={{ maxWidth: 1100, margin: "auto", padding: "20px 12px 90px", fontFamily: "system-ui" }}>
      <header style={{ display: "flex", justifyContent: "space-between" }}>
        <Link to="/">Presents</Link>
        <UserButton />
      </header>

      {loading ? <p role="status">Loading your profile...</p> : error ? (
        <p role="alert">Could not load your profile from Hasura. {error.graphQLErrors?.[0]?.extensions?.code || "Check your session and connection."} {error.graphQLErrors?.[0]?.extensions?.hint}</p>
      ) : !profile ? (
        <p role="alert">{data?.users?.length ? "Multiple profiles found for this account." : "No profile linked to this account."}</p>
      ) : (
        <>
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <p>@{profile.username} · {profile.gifts.length} gifts</p>
            <Link to={'/u/' + encodeURIComponent(profile.username)}>View public profile</Link>
          </div>
          <Homepage profile={profile} refetch={refetch} />
        </>
      )}
      {!loading && <p style={{ textAlign: "center" }}>
        <button onClick={() => refetch().catch(() => alert("Could not refresh your list."))}>Refresh</button>
      </p>}
    </main>
  );
}
