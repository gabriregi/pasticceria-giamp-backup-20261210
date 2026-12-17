"use client";

import { useEffect, useState } from "react";

/** True when rendered inside an iframe (e.g. the side-by-side demo). */
export function useInIframe() {
  const [inIframe, setInIframe] = useState(false);
  useEffect(() => {
    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }
  }, []);
  return inIframe;
}

/** Re-renders every `intervalMs` so relative timestamps stay fresh. */
export function useNow(intervalMs = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}
