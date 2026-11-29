"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
const FarmCanvas = dynamic(() => import("../three/FarmCanvas"), { ssr: false });

// Move one persistent renderer between reserved figure boxes. Section clipping
// remains native even during rapid scrolling, font swaps and anchor navigation.
export function StoryViewport({ dprMax, allowParticles }: { dprMax: number; allowParticles: boolean }) {
  const [mount, setMount] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    const host = document.createElement("div");
    host.className = "km-atlas-renderer";
    const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-scene-slot]"));
    const ratios = new Map<Element, number>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) ratios.set(entry.target, entry.intersectionRatio);
      const closest = slots.reduce((a, b) => (ratios.get(a) || 0) >= (ratios.get(b) || 0) ? a : b);
      if ((ratios.get(closest) || 0) > 0 && closest !== host.parentNode) closest.appendChild(host);
    }, { threshold: [0, .1, .35, .6, .85, 1] });
    slots[0]?.appendChild(host);
    slots.forEach(slot => observer.observe(slot));
    setMount(host);
    return () => { observer.disconnect(); host.remove(); };
  }, []);
  return mount && createPortal(<FarmCanvas dprMax={dprMax} allowParticles={allowParticles} />, mount);
}
