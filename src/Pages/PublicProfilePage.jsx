import { profileLabel } from "../Components/ProfileNames";
import ThemePicker from "../themes/ThemePicker";
import Homepage from "./Homepage";
import ListLoader from "../Components/ListLoader";
import { Link, useParams } from "react-router-dom";
import { gql, useQuery } from "@apollo/client";

const PUBLIC_PROFILE = gql`
  query PublicProfile($username: String!) {
    users(where: {username: {_eq: $username}}, limit: 1) {
      username
      display_name
      avatar_url
      gifts: owner(where: {is_public: {_eq: true}}, order_by: {created_at: desc}) {
        id
        name
        price
        description
        category
        url
        image_url
      }
    }
  }
`;

export default function PublicProfilePage() {
  const { username = "" } = useParams();
  const normalized = username.replace(/^:/, "");
  const { data, loading, error } = useQuery(PUBLIC_PROFILE, {
    context: { publicProfile: true },
    fetchPolicy: "no-cache",
    variables: { username: normalized },
  });

  if (loading) return <ListLoader>Loading wish list…</ListLoader>;
  if (error) return <div style={{ padding: 24, color: "red" }}>Could not load this public profile. Please try again.</div>;

  const user = data?.users?.[0];
  if (!user) return <div style={{ padding: 24 }}>No user “{normalized}”.</div>;

  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" to="/">Presents</Link>
        <ThemePicker />
        <Link to="/dashboard">My list</Link>
      </header>
      <div className="tools">
        {user.avatar_url && <img className="avatar" src={user.avatar_url} referrerPolicy="no-referrer" alt="" />}
        <p>{profileLabel(user)} · {user.gifts.length} public gifts</p>
      </div>
      <Homepage key={user.username} profile={user} readOnly />
    </main>
  );
}
