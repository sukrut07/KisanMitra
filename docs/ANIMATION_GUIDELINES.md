# Animation Guidelines

- **Unified Coordinator**: `components/animation/ScrollProvider.tsx` registers ONE GSAP `ScrollTrigger` timeline synchronized with Lenis smooth scrolling via `gsap.ticker`.
- **Zero React Frame Re-Renders**: Scroll callbacks mutate `storyRef.current` directly; Three.js `useFrame` reads the ref each frame without triggering React state reconciliation.
- **UI Micro-Transitions**: Lightweight CSS transitions and `motion` (`Reveal.tsx`) are used only for non-WebGL discrete section entrances, never animating the same DOM element controlled by GSAP.
- **Reduced Motion**: When `prefers-reduced-motion: reduce` matches (`useReducedMotion()`), Lenis, ScrollTrigger pinning, and WebGL `<Canvas>` are completely disabled; `SceneFallback.tsx` renders static WebP artwork with full interactive controls preserved.
