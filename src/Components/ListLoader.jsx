import { useId } from "react";
import "./ListLoader.css";

export default function ListLoader({ children }) {
  const ribbonId = useId();
  const ribbon = `url(#${ribbonId})`;

  return (
    <div className="list-loader" role="status">
      <svg className="list-loader-icon" viewBox="0 0 112 104" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={ribbonId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--loader-end)" />
            <stop offset="100%" stopColor="var(--loader-start)" />
          </linearGradient>
        </defs>
        <path d="M25 53v32a4 4 0 0 0 4 4h54a4 4 0 0 0 4-4V53"
          fill="none" stroke="var(--loader-start)" strokeWidth="2.5" strokeLinecap="round" />
        <g className="list-loader-trim">
          <rect className="list-loader-lid" x="21" y="41" width="70" height="12" rx="3.5"
            fill="none" stroke="var(--loader-start)" strokeWidth="2.5" />
          <rect className="list-loader-ribbon-across" x="24" y="64" width="64" height="7" rx="1.5" fill={ribbon} />
          <rect className="list-loader-ribbon-down" x="52" y="40" width="8" height="50" rx="1.5" fill={ribbon} />
          <g className="list-loader-tails" fill={ribbon}>
            <path d="M54 40c-2 5-6 9-11 12l5 1 1 5c5-4 8-10 9-16Z" />
            <path d="M58 40c2 5 6 9 11 12l-5 1-1 5c-5-4-8-10-9-16Z" />
          </g>
          <g className="list-loader-loops" fill="none" stroke={ribbon} strokeWidth="3" strokeLinejoin="round">
            <path d="M56 40C49 39 36 36 36 29c0-5 4-7 9-5 5 2 9 10 11 16Z" />
            <path d="M56 40C63 39 76 36 76 29c0-5-4-7-9-5-5 2-9 10-11 16Z" />
          </g>
          <rect className="list-loader-knot" x="52" y="36.5" width="8" height="8.5" rx="3.5" fill={ribbon} />
          <g className="list-loader-sparkles" fill="var(--loader-end)" opacity=".7">
            <path d="M14 49q0 4-5 5 5 1 5 5 0-4 5-5-5-1-5-5Z" />
            <path d="M97 30q0 3-3.5 3.5 3.5 .5 3.5 3.5 0-3 3.5-3.5-3.5-.5-3.5-3.5Z" />
          </g>
        </g>
      </svg>
      {children}
    </div>
  );
}
