# Privacy & Data Governance

- Crop photographs and Soil Health Card scans never receive unauthenticated public URLs.
- Regional disease surveillance (`GET /api/v1/surveillance`) excludes farms whose owner disabled `surveillance_consent` in `PUT /api/v1/preferences`.
- Voice audio is never continuously recorded or stored on disk; recordings trigger only on explicit user action.
- Signing out clears local IndexedDB snapshots and cached offline advisories (`clearOfflineDataOnLogout()`).
