# ADR 0002 — Offline-First PWA Over Native Mobile

- **Date**: 2026-11-29
- **Status**: Accepted
- **Context**: Small and marginal farmers use budget Android devices over intermittent rural connectivity, while needing rapid updates in Marathi, Hindi, and English.
- **Decision**: Deliver **KisanMitra Farmer** (`/[locale]/farmer`) as an installable Next.js Progressive Web App with `manifest.webmanifest`, Service Worker (`sw.js`), `Dexie.js` IndexedDB offline diary/snapshot persistence, and `localStorage` saved advisory reader.
- **Alternatives considered**: Separate React Native / Flutter mobile repository.
- **Advantages**: Zero app-store distribution delay, shared TypeScript contracts with desktop dashboard, immediate LAN/HTTPS testing, small bundle size with zero WebGL dependencies.
- **Trade-offs**: Native background push and hardware microphone/camera access depend on trusted HTTPS contexts and browser Web Speech support.
- **Review conditions**: Revisit native shell wrapper only if offline background sync or hardware sensor bridges require OS-level permissions unavailable in Web APIs.
