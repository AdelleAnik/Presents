import { useState } from "react";
import GiftIcon from "@mui/icons-material/CardGiftcard";

export default function GiftImage({ src }) {
  const [broken, setBroken] = useState(null);
  return src && src !== broken ? (
    <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
  ) : <GiftIcon className="gift-placeholder" aria-hidden="true" />;
}
