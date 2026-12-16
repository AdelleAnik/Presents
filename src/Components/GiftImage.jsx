import { useEffect, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import GiftIcon from "@mui/icons-material/CardGiftcard";
import { isPhoto, loadPhoto } from "../utils/photos";

function UploadedPhoto({ src, ...props }) {
  const { getToken, isSignedIn } = useAuth();
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!isSignedIn) return;
    const controller = new AbortController();
    let url;
    loadPhoto(getToken, src, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPreview(url);
    }).catch(() => { /* Show the placeholder on failure. */ });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, isSignedIn, getToken]);
  return <ImageWithFallback src={isSignedIn ? preview : src} {...props} />;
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
