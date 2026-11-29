# ADR 0004 — Single WebGL Canvas with Scroll Camera Rig

- **Date**: 2026-11-29
- **Status**: Accepted
- **Context**: Multi-section 3D landing pages often mount multiple `<Canvas>` elements per section, exhausting browser WebGL contexts and degrading mobile/low-end hardware.
- **Decision**: Mount ONE dynamically imported React Three Fiber `<Canvas>` (`FarmCanvas.tsx`) spanning Hero, Soil Strata, and Climate storytelling scenes, controlled by one GSAP ScrollTrigger + Lenis timeline writing to a mutable ref (`ScrollProvider.tsx`), with automatic static image fallback (`SceneFallback.tsx`) when `prefers-reduced-motion: reduce`, narrow mobile viewports, or missing WebGL are detected.
- **Alternatives considered**: Per-section Three.js canvases or CSS-only 3D cards.
- **Advantages**: Single WebGL context, zero React re-renders during scroll, explicit geometry/material disposal, zero WebGL code bundled into `/[locale]/farmer` or `/[locale]/dashboard`.
- **Trade-offs**: Mobile users (<740px) see crisp static photographic fallback (`farm-specimen.webp`) by design for LCP and battery health.
- **Review conditions**: Reassess mobile WebGL tiering if compressed GLB field assets under 300 KB are introduced.
