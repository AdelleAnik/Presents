import { SignedIn, SignedOut } from "@clerk/clerk-react";
import Gift from "@mui/icons-material/CardGiftcardRounded";
import BrandLink from "../Components/BrandLink";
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
  const { data, loading, error, refetch } = useQuery(PUBLIC_PROFILE, {
    context: { publicProfile: true },
    notifyOnNetworkStatusChange: true,
    fetchPolicy: "no-cache",
    variables: { username: normalized },
  });

  if (loading) return <ListLoader>Loading wish list…</ListLoader>;
  const user = data?.users?.[0];
  if (error || !user) return (
    <main className="auth-page">
      <section className="tools">
        <span aria-hidden="true" style={{ fontSize: "3rem" }}>🎁</span>
        <h1 style={{ color: "var(--hero-title)" }}>{error ? "Couldn’t load this profile" : "Profile not found"}</h1>
        <p>{error ? "Please check your connection and try again." : "This profile may have been deleted or its link may have changed."}</p>
        <div className="actions">
          {error && <button onClick={() => refetch().catch(() => {})}>Try again</button>}
          <Link to="/">Back to home</Link>
        </div>
      </section>
    </main>
  );

  return (
    <main className="shell">
      <header className="topbar">
        <BrandLink />
        <ThemePicker />
        <SignedIn><Link className="list-link" to="/dashboard"><Gift fontSize="small" />My list</Link></SignedIn>
        <SignedOut><Link className="list-link create-list" to="/sign-up"><Gift fontSize="small" />Create my list</Link></SignedOut>
      </header>
      <p className="public-handle">{profileLabel(user)}</p>
      {user.avatar_url && <div className="tools">
        <img className="avatar" src={user.avatar_url} referrerPolicy="no-referrer" alt="" />
      </div>}
      <Homepage key={user.username} profile={user} readOnly />
    </main>
  );
}
