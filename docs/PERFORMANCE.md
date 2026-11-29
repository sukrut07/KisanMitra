# Performance Targets & Bundle Audit

## Engineering Targets
- Landing page LCP < 2.5s on representative broadband hardware.
- CLS < 0.1 across viewports.
- Zero WebGL (`three`, `@react-three/fiber`, `@react-three/drei`) or `gsap`/`lenis` code in `/[locale]/farmer` and `/[locale]/dashboard` initial bundles.
- Single `<Canvas>` on `/` with DPR capped (`1.0–1.6`), visibility-based pausing (`frameloop`), and automatic static fallback (`farm-specimen.webp`) on mobile (`<740px`) and `prefers-reduced-motion: reduce`.

## Measured Build & Client Chunk Inspection (Next.js 16.4.6 webpack)

Measured directly from `.next/server/app/*/page_client-reference-manifest.js` after `npm run build`:

| Route Component | Client Entry Chunks | Total Entry Chunk Size | `WebGLRenderer` | `ScrollTrigger` (GSAP) | `recharts` |
|---|---|---|---|---|---|
| `/` (`MarketingLanding.tsx`) | 6 | 356 KB (R3F `<Canvas>` dynamically code-split on demand) | Deferred | Included | Absent |
| `/[locale]/farmer` (`FarmerWorkspace.tsx`) | 4 | 138 KB | Absent | Absent | Absent |
| `/[locale]/dashboard` (`DashboardWorkspace.tsx`) | 4 | 478 KB | Absent | Absent | Included |
