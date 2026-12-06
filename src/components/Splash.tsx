"use client";
import { useEffect, useState } from "react";

const FLAG = "jt-splash";

/** The opening screen. Plays once per visit; a tap skips it. The hiding rule for repeat visits lives in layout.tsx. */
export function Splash() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    try { sessionStorage.setItem(FLAG, "1"); } catch {}
  }, []);
  if (done) return null;
  return (
    <div className="splash" role="presentation" onClick={() => setDone(true)} onAnimationEnd={(e) => e.animationName === "splash-out" && setDone(true)}>
      <div className="splash-glow" />
      <div className="splash-lines" />
      <svg viewBox="0 0 24 24" aria-hidden="true" className="splash-mark">
        <path className="splash-trace" d="M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8" />
        <path className="splash-runner" pathLength="1" d="M6 16c5 0 7-8 12-8a4 4 0 0 1 0 8c-5 0-7-8-12-8a4 4 0 1 0 0 8" />
      </svg>
      <div className="splash-name" aria-hidden="true">
        {"JAM TRACK".split("").map((c, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties} className={c === " " ? "w-3" : i > 3 ? "text-lime" : ""}>{c}</span>
        ))}
      </div>
      <p className="splash-tag">Learn · Practice · Excel</p>
    </div>
  );
}
