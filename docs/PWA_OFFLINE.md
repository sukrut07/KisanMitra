# PWA & Offline Storage (`frontend/lib/offline-db.ts`, `sw.js`, `offline.html`)

- **Installability**: `frontend/public/manifest.webmanifest` (`start_url: /mr/farmer`, `display: standalone`, icons 192px & 512px).
- **IndexedDB (`Dexie.js`)**: `kisanmitra-offline` stores `pendingDiary`, `pendingObservations`, and bounded-TTL `cachedSnapshots` (`workspace`, `twin-<fid>`) alongside `localStorage` advisory cards (`km-advice`).
- **Idempotency & Privacy**: Every queued diary/water record carries a client UUID `request_id` deduplicated by the database unique constraint. Sign-out calls `clearOfflineDataOnLogout()` and removes `km-advice`.
- **Service Worker (`sw.js`)**: Precaches `/offline.html`, `/manifest.webmanifest`, icons, and serves the offline reader when navigation fails offline.
