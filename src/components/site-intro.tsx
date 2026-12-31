"use client";

import { useEffect, useState } from "react";
import { LogoMark } from "./logo";

const INTRO_KEY = "aurem-intro-seen";
const HOLD_MS = 1400;

/**
 * First-visit splash: the AUREM mark shows first, then fades away to reveal
 * the page. Shown once per browser session, never in the admin area.
 */
export function SiteIntro() {
  const [visible, setVisible] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(INTRO_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen || window.location.pathname.startsWith("/admin")) return;
    setVisible(true);
    const fade = window.setTimeout(() => {
      try {
        sessionStorage.setItem(INTRO_KEY, "1");
      } catch {}
      setDone(true);
    }, HOLD_MS);
    return () => window.clearTimeout(fade);
  }, []);

  useEffect(() => {
    if (!done) return;
    const remove = window.setTimeout(() => setVisible(false), 800);
    return () => window.clearTimeout(remove);
  }, [done]);

  if (!visible) return null;

  return (
    <div className={`site-intro${done ? " is-done" : ""}`} aria-hidden={done}>
      <div className="logo-spin">
        <LogoMark className="h-16 w-auto" />
      </div>
      <span className="font-hand text-2xl font-bold uppercase tracking-[0.28em]">
        Aurem
      </span>
    </div>
  );
}
