"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export default function NavigationRail({ children }: { children: ReactNode }) {
  const [compact, setCompact] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    try { setCompact(localStorage.getItem("fm27-compact-nav") === "1"); } catch {}
    const desktop = matchMedia("(min-width: 1025px)");
    const close = () => drawer.current?.close();
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  return <>
    <button className="menu-toggle" aria-label="Open navigation" aria-haspopup="dialog"
      onClick={() => drawer.current?.showModal()}>
      <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M3 6h18M3 12h18M3 18h18"/>
      </svg>
    </button>
    <aside className="rail" data-compact={compact}>
      <button className="rail-toggle" aria-label={compact ? "Expand navigation" : "Collapse navigation"}
        onClick={() => {
          setCompact(!compact);
          try { localStorage.setItem("fm27-compact-nav", compact ? "0" : "1"); } catch {}
        }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m14 6-6 6 6 6"/>
        </svg>
      </button>
      {children}
    </aside>
    <dialog className="rail drawer" aria-label="Navigation" ref={drawer}
      onClick={event => {
        if (event.target === event.currentTarget || (event.target as Element).closest("a")) drawer.current?.close();
      }}>
      <button className="close-menu" aria-label="Close navigation" onClick={() => drawer.current?.close()}>×</button>
      {children}
    </dialog>
  </>;
}
