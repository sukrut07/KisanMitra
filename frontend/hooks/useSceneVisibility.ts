"use client";
import { RefObject, useEffect, useState } from "react";

export function useSceneVisibility(ref: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let inView = false;
    const onVis = () => setVisible(inView && !document.hidden);
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === el) { inView = entry.isIntersecting; onVis(); }
        }
      },
      { threshold: 0.02 },
    );
    io.observe(el);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ref]);
  return visible;
}
