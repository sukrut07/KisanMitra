# Model Card — Crop Suitability & Rotation Baseline

- **Endpoint**: `POST /api/v1/suitability/estimate` and `POST /api/v1/rotation/plan`.
- **Architecture**: Transparent rule-based botanical family break and climatic/soil envelope scoring (`backend/app/agronomy.py`).
- **Status**: Explicitly labeled `educational_baseline` in API responses.
- **Known limitations**: Not a yield prediction model or regional agronomic prescription; excludes market price, pest reservoir history, and micro-topography. Always consult local KVK trials.
