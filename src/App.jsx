import ThemePicker from "./themes/ThemePicker";
import "./App.css";
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation, useParams } from "react-router-dom";
import { SignedIn, SignedOut, SignIn, SignUp, UserButton } from "@clerk/clerk-react";
import BrandLink from "./Components/BrandLink";
import PublicProfilePage from "./Pages/PublicProfilePage";
import DashboardPage from "./Pages/DashboardPage";
import { publicProfilePath } from "./utils/publicProfilePath";

function LegacyPublicProfile() {
  const { username } = useParams();
  const { search, hash } = useLocation();
  const pathname = publicProfilePath(username);

  if (pathname.startsWith("/u/")) return <PublicProfilePage />;
  return <Navigate to={{ pathname, search, hash }} replace />;
}

function AuthPage({ children }) {
  return (
    <main className="auth-page">
      <BrandLink className="auth-brand"><span aria-hidden="true">🎁</span> Presents</BrandLink>
      {children}
    </main>
  );
}

function Home() {
  return (
    <main className="shell">
      <header className="topbar">
        <BrandLink />
        <ThemePicker />
        <SignedOut><Link to="/sign-in">Sign in</Link></SignedOut>
        <SignedIn><UserButton /></SignedIn>
      </header>
      <section className="hero">
        <span aria-hidden="true">🎁</span>
        <h1>What’s on your wish list?</h1>
        <p>Save the things you love, share your favorites and let friends spin the wheel for a surprise.</p>
        <SignedOut><Link className="primary" to="/sign-up">Create my list</Link></SignedOut>
        <SignedIn><Link className="primary" to="/dashboard">Open my list</Link></SignedIn>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route index element={<Home />} />
        <Route path="/sign-in/*" element={<AuthPage><SignIn signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" routing="path" path="/sign-in" /></AuthPage>} />
        <Route path="/sign-up/*" element={<AuthPage><SignUp fallbackRedirectUrl="/dashboard" signInUrl="/sign-in" routing="path" path="/sign-up" /></AuthPage>} />
        <Route path="/u/:username" element={<LegacyPublicProfile />} />
        <Route path="/dashboard" element={
          <>
            <SignedOut><Navigate to="/sign-in" replace /></SignedOut>
            <SignedIn><DashboardPage /></SignedIn>
          </>
        } />
        <Route path="/:username" element={<PublicProfilePage />} />
      </Routes>
    </BrowserRouter>
  );
}
