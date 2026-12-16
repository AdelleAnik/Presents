import { useState } from "react";
import { useUser } from "@clerk/clerk-react";

export const generatedHandle = username => /^wish-[a-f0-9]{16}$/.test(username);
export const profileLabel = profile => generatedHandle(profile.username)
  ? profile.display_name : "@" + profile.username;

function accountName(user) {
  const google = user?.externalAccounts?.find(account => account.provider === "google");
  const fullName = user?.fullName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    [google?.firstName, google?.lastName].filter(Boolean).join(" ").trim();
  if (!fullName || fullName.includes("@")) return "";
  return fullName.length <= 60 ? fullName : fullName.split(/\s+/)[0].slice(0, 60);
}

function handle(name) {
  return name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
}

export default function ProfileNames({ profile }) {
  const { user } = useUser();
  const legacy = generatedHandle(profile?.username);
  const suggest = !profile || (legacy && profile.display_name === "Gift lover");
  const [name, setName] = useState(() => suggest ? accountName(user) : profile.display_name);
  const [custom, setCustom] = useState(legacy || !profile ? null : profile.username);
  const [keepLink, setKeepLink] = useState(false);
  const username = custom ?? handle(name);
  return <>
    <label>Display name<input required name="display_name" maxLength={60} value={name}
      onChange={event => setName(event.target.value)} /></label>
    {legacy && <label><input type="checkbox" style={{ width: "auto", display: "inline" }}
      checked={keepLink} onChange={event => setKeepLink(event.target.checked)} /> Keep my current public link</label>}
    {keepLink ? <input type="hidden" name="username" value={profile.username} /> : <>
      <label>Username<input required name="username" pattern="[a-zA-Z0-9_\-]{1,40}" maxLength={40}
        title="Letters, numbers, underscores or hyphens" autoCapitalize="none"
        value={username} onChange={event => setCustom(event.target.value)} /></label>
      {username && <small style={{ overflowWrap: "anywhere" }}>/u/{username.toLowerCase()}</small>}
      {profile && username !== profile.username && <small>Saving this username will change your public link.</small>}
    </>}
    {suggest && <small>Your name and username will be public when you save.</small>}
  </>;
}
