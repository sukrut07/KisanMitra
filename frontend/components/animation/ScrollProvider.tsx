"use client";
import { createContext, useContext, useEffect, useRef, type MutableRefObject, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

export interface StoryScrollState {
  heroProgress: number;
  soilExplode: number;
  climateRain: number;
  angle: number;
  zoom: number;
  roots: boolean;
  moisture: boolean;
  explode: boolean | null;
  networkZoom: number;
  pointerX: number;
  pointerY: number;
  slotHovered: boolean;
  manualLayer: number | null;
  manualRain: boolean | null;
}

const DEFAULT_STATE: StoryScrollState = {
  heroProgress: 0,
  soilExplode: 0,
  climateRain: 0,
  angle: 0, zoom: 1, roots: true, moisture: false, explode: null,
  networkZoom: 0,
  pointerX: 0,
  pointerY: 0,
  slotHovered: false,
  manualLayer: null,
  manualRain: null,
};

const StoryContext = createContext<MutableRefObject<StoryScrollState>>({
  current: { ...DEFAULT_STATE },
});

export function useStoryState() {
  return useContext(StoryContext);
}

export function ScrollProvider({
  enabled,
  onLayerChange,
  children,
}: {
  enabled: boolean;
  onLayerChange?: (idx: number) => void;
  children: ReactNode;
}) {
  const stateRef = useRef<StoryScrollState>({ ...DEFAULT_STATE });

  useEffect(() => {
    const onPointer = (e: PointerEvent) => {
      stateRef.current.pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      stateRef.current.pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => window.removeEventListener("pointermove", onPointer);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });
    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);


    const ctx = gsap.context(() => {
      const heroEl = document.getElementById("home");
      if (heroEl) {
        ScrollTrigger.create({
          trigger: heroEl,
          start: "top top",
          end: "bottom top",
          scrub: true,
          onUpdate: (self) => {
            stateRef.current.heroProgress = self.progress;
            heroEl.style.setProperty("--parallax", (self.progress * 35) + "px");
          },
        });
      }

      const soilEl = document.getElementById("technology");
      if (soilEl) {
        ScrollTrigger.create({
          trigger: soilEl,
          start: "top center",
          end: "bottom bottom",
          scrub: true,
          onUpdate: (self) => {
            stateRef.current.soilExplode = self.progress;
            const nextLayer = Math.min(5, Math.floor(self.progress * 6));
            if (stateRef.current.manualLayer === null) onLayerChange?.(nextLayer);
          },
        });
      }

      const climateEl = document.getElementById("climate");
      if (climateEl) {
        ScrollTrigger.create({
          trigger: climateEl,
          start: "top 75%",
          end: "bottom 25%",
          scrub: true,
          onUpdate: (self) => {
            stateRef.current.climateRain = self.progress;
          },
        });
      }

    });

    let mounted = true;
    void document.fonts.ready.then(() => { if (mounted) ScrollTrigger.refresh(); });
    return () => {
      mounted = false;
      ctx.revert();

      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [enabled, onLayerChange]);

  return <StoryContext.Provider value={stateRef}>{children}</StoryContext.Provider>;
}
