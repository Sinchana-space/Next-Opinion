import React from "react";
import { Link } from "react-router-dom";

/** NextOpinion logo: a medical cross confirmed by a second "check" badge. */
export default function Logo({ size = 36, to = "/", showText = true, className = "" }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2.5 select-none ${className}`} aria-label="NextOpinion home">
      <img src="/logo.svg" width={size} height={size} alt="" className="drop-shadow-[0_4px_14px_rgba(99,102,241,0.45)]" />
      {showText && (
        <span className="font-display font-bold tracking-tight text-white" style={{ fontSize: size * 0.62 }}>
          Next<span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-300 to-violet-300">Opinion</span>
        </span>
      )}
    </Link>
  );
}
