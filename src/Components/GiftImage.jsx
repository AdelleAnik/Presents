import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import GiftIcon from "@mui/icons-material/CardGiftcard";
import { isPhoto, loadPhoto } from "../utils/photos";

const PhotoCache = createContext(null);

// Keep downloads across category navigation, but never across profiles or sessions.
export function GiftPhotos({ children }) {
  const photos = useMemo(() => new Map(), []);
  useEffect(() => () => {
    for (const entry of photos.values()) {
      entry.controller.abort();
      if (entry.url) URL.revokeObjectURL(entry.url);
    }
    photos.clear();
  }, [photos]);
  return <PhotoCache.Provider value={photos}>{children}</PhotoCache.Provider>;
}

function UploadedPhoto({ src, ...props }) {
  const { getToken, isSignedIn } = useAuth();
  const photos = useContext(PhotoCache);
  const [preview, setPreview] = useState(() => photos?.get(src)?.url);
  useEffect(() => {
    if (!photos) return;
    let entry = photos.get(src);
    if (!entry) {
      const controller = new AbortController();
      entry = { controller };
      photos.set(src, entry);
      entry.ready = loadPhoto(isSignedIn ? getToken : null, src, controller.signal).then(blob => {
        if (!controller.signal.aborted) entry.url = URL.createObjectURL(blob);
      }).catch(() => {
        if (photos.get(src) === entry) photos.delete(src);
      });
    }
    let active = true;
    entry.ready.then(() => {
      if (active && entry.url) setPreview(entry.url);
    });
    return () => { active = false; };
  }, [photos, src, isSignedIn, getToken]);
  return <ImageWithFallback src={photos ? preview : src} {...props} />;
}

function ImageWithFallback({ src, alt = "", style }) {
  const [broken, setBroken] = useState(null);
  return src && src !== broken ? (
    <img src={src} alt={alt} style={style} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
  ) : <GiftIcon className="gift-placeholder" aria-hidden="true" />;
}

export default function GiftImage(props) {
  return isPhoto(props.src) ? <UploadedPhoto key={props.src} {...props} /> : <ImageWithFallback {...props} />;
}
