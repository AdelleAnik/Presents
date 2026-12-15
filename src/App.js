import "./App.css";
import { BrowserRouter, Routes, Route, Link, Navigate } from "react-router-dom";
import { SignedIn, SignedOut, SignIn, SignUp, UserButton } from "@clerk/clerk-react";
import PublicProfilePage from "./Pages/PublicProfilePage";
import DashboardPage from "./Pages/DashboardPage";

function Home() {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" to="/">Presents</Link>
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
        <Route path="/sign-in/*" element={<SignIn signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" routing="path" path="/sign-in" />} />
        <Route path="/sign-up/*" element={<SignUp fallbackRedirectUrl="/dashboard" signInUrl="/sign-in" routing="path" path="/sign-up" />} />
        <Route path="/u/:username" element={<PublicProfilePage />} />
        <Route path="/dashboard" element={
          <>
            <SignedOut><Navigate to="/sign-in" replace /></SignedOut>
            <SignedIn><DashboardPage /></SignedIn>
          </>
        } />
      </Routes>
    </BrowserRouter>
  );
}
