# KisanMitra Master Problem Statement & System Analogy Documentation

> **Problem Statement**: **PS 03 — Farmers: Climate and Crop Decisions**  
> **Document Scope**: Authoritative master analysis of the real-world agricultural decision gap, system design analogy, safety invariants, deterministic vs. ML boundary, and verified platform implementation across KisanMitra 2.0.

---

## 1. Executive Summary of the Problem Statement

Small and marginal farmers make high-stakes, irreversible biological and financial decisions every week—when to sow, how much groundwater to pump, whether foliar spots signal early blight or harmless nutrient stress, and whether to spray before approaching monsoon rain. Yet the digital tools available to them fail at the moment of action because they separate **weather feeds**, **soil lab sheets**, **crop growth stage**, **multilingual communication**, and **agronomic oversight** into disconnected silos.

Generic broadcast SMS alerts or standalone black-box disease-classification apps create four compounding failure modes:

1. **Context-Blind Advisories**: Broadcast advisories ignore each plot's crop species, sowing date (`days_after_sowing`), growth-stage crop coefficient ($K_c$), soil texture, and recent irrigation volume.
2. **Unit & Transcription Corruption in Soil Health Cards**: Physical lab Soil Health Cards mix units (`kg/ha`, `ppm`, `mg/kg`, `dS/m`). Silent automated unit assumptions or hallucinated OCR numbers cause miscalculated fertilizer and soil amendment decisions.
3. **Unsafe Black-Box ML Vision Outputs**: Consumer leaf-scanner apps routinely output overconfident disease labels or autonomous chemical dosages on out-of-distribution crops (e.g., classifying onion or soybean foliage through a tomato-only checkpoint) without quality gates or human verification.
4. **Linguistic & Connectivity Exclusion**: Critical operational workflows stall when rural cellular coverage drops (`2G/3G` dead zones) or when terminology is locked in English rather than regional Indian scripts (`मराठी`, `हिन्दी`, `ગુજરાતી`, `ਪੰਜਾਬੀ`, `ಕನ್ನಡ`, `தமிழ்`, `తెలుగు`, `বাংলা`).

KisanMitra resolves PS 03 by uniting three specialized, role-scoped surfaces—the **Public 3D Educational Atlas**, the **Offline-First Farmer Mobile PWA**, and the **Expert & FPO Analytical Intelligence Dashboard**—behind a single FastAPI modular monolith (`backend/app/`) with strict ownership/organization boundaries and zero fabricated predictions.

---

## 2. Core Design Analogy: The Aviation Flight Deck & Clinical ER Triage Loop

To engineer software that earns trust in high-risk rural livelihoods, KisanMitra deliberately rejects the *"AI Oracle Chatbot"* paradigm. Instead, every architectural decision in KisanMitra follows a composite analogy combining two proven safety-critical domains: **an Aviation Flight Deck (Deterministic Instruments)** paired with **a Clinical Hospital Triage Loop (Human-in-the-Loop Specialist Sign-Off)**.

```mermaid
flowchart LR
    A["Farmer Observation<br/>(Photo · Voice · Soil Card)"] --> B["Instrument Check<br/>(Quality Gate · Unit Audit)"]
    B --> C["Deterministic Physics<br/>(FAO-56 Water · Stage Kc · Open-Meteo)"]
    B --> D["Preliminary Triage<br/>(ONNX Vision Scoped to 3 Crops)"]
    C --> E["Plot Digital Twin<br/>(Single Source of Truth)"]
    D --> E
    E --> F["Agronomist / Attending Specialist<br/>(Split Review · Full Provenance)"]
    F --> G["Localized Farmer Advisory<br/>(Voice Playback · Offline IndexedDB)"]
```

### Why This Analogy Matters (Side-by-Side System Mapping)

| Real-World Farming Challenge | Aviation / Clinical Analogy | Exact KisanMitra Software Implementation | Safety & Trust Invariant Enforced |
|---|---|---|---|
| **How much water does my field actually need this week?** | **Calibrated Pitot/Altimeter Instruments**: Pilots never ask a language model to guess airspeed; deterministic avionics compute physics directly from sensor pressure. | Deterministic **FAO-56 Penman-Monteith water planner** in `backend/app/intelligence.py` & `routes_v2.py`: $\max(0,\; ET_0 \times K_c - \text{effective rain}) \times \text{area} \div \text{efficiency}$. | Zero LLM arithmetic. Explicit assumptions (`efficiency_a`, `efficiency_b`, ₹/1000L) and transparent idempotent `water_logs` (`request_id` UUID). |
| **Is my tomato leaf spot Early Blight or scorch?** | **ER X-Ray Screening Nurse -> Attending Physician**: A triage scan flags urgent abnormalities immediately, while complex or unknown presentations escalate straight to the doctor. | **`ConCaPlant-d76fe187` MobileNetV3 ONNX** (`onnx_vision.py`): checks blur/lighting quality first (`clean_photo`), screens **only** `tomato`, `potato`, `pepper`, returns `preliminary` / `uncertain` / `unsupported_crop` / `model_unavailable`, and routes **all** cases to `/cases/{cid}/review`. | No autonomous pesticide prescriptions. Out-of-scope crops (onion, soybean, wheat, rice, maize) bypass the CNN cleanly (`unsupported_crop`) straight to human review. |
| **Reading my paper Soil Health Card** | **Signed Pathology Lab Report Check**: Before entering lab values into an EHR, a clinician verifies printed numerical values alongside the scanned lab sheet (`kg/ha` vs `ppm`). | **Soil Card Confirmation Workflow** (`soil_reports` table + Tesseract OCR + side-by-side manual edit grid): extracts first-page text when language pack exists, flags `language_unavailable` honestly if missing, and requires farmer confirmation of value + printed unit before saving. | Raw uploaded document remains attached (`/soil-reports/{id}/document` behind session auth); zero silent unit conversions. |
| **Unexpected storm or heatwave mid-season** | **Flight Plan Re-dispatch on SIGMET Weather Advisory**: Dispatchers automatically hold takeoff or revise waypoints when severe convective weather enters the route corridor. | **Climate-to-Action Engine** (`agronomy.py` `reassess_calendar_for_weather`): checks Open-Meteo 7-day forecast against stage actions (`>= 10 mm` rain or `>= 38 °C` heat), reschedules pending irrigation/spraying with explicit `calendar_revisions` reason logs and deduplicated `farm_alerts`. | Weather cache expires at `30 min` (`cached` vs `live`), flags `stale` after `24 h`, and falls back explicitly when external Open-Meteo is unreachable. |
| **Multiple nearby farms reporting foliar symptoms** | **Public Health Epidemiological Pulse Map**: Clinics anonymize zip-code centroids to spot spatial disease clusters without exposing patient identity. | **Haversine DBSCAN Regional Surveillance** (`surveillance.py`): clusters spatially dense cases (`eps_km`, `min_samples`) across same-organization farms, respecting per-farmer `surveillance_consent` opt-out preferences. | Anonymous organization-scoped spatial density only; precise farm images and coordinates remain private under owner/org checks (`404` across foreign accounts). |
| **Asking questions in regional dialect during farm walks** | **Bilingual Hospital Interpreter + Dictation Chart**: Audio is transcribed into an editable clinical note checked by the speaker—never silently saved without consent. | **Voice Pipeline** (`voice.py` + `VoiceRecorder.tsx`): BHASHINI ASR/TTS adapter when configured, runtime **Web Speech API** + **16 kHz mono PCM WAV** capture fallback, editable transcript box, and deterministic diary intent extraction (`irrigation`, `planting`, `harvest`, `inspection`, `general`). | Farmers review and edit every dictated word before committing to the Dexie offline queue or PostgreSQL/SQLite backend. |
| **Patchy rural network mid-field** | **Aircraft Black-Box & Offline EFB Sync**: Checklist logs and flight plans live locally on the tablet and synchronize idempotently once ground link returns. | **PWA + Dexie IndexedDB (`offline.ts` + `sw.js`)**: Advisories, tasks, and pending diary entries persist locally on-device with clear online/offline indicators and automatic background flush (`Last sync` timestamp) without losing edits. | Offline actions queue locally with UUID idempotency; sign-out wipes personal offline IndexedDB stores cleanly. |

---

## 3. Detailed Domain Workflow & Three-Surface Separation

### 3.1 Three Experiences, One Authorized Core
Like separating an **Airline Public Route Map**, a **Pilot Electronic Flight Bag (EFB)**, and **Air Traffic Control (ATC) Operations**:

1. **KisanMitra Public Website (`/[locale]` + 7 Sub-Pages)**:
   - Built with Next.js App Router, Tailwind CSS v4, React Three Fiber (`FarmCanvas` + `SoilLayers` + `CropInstances` + `RootSystem` + `ClimateEffects`), GSAP `ScrollTrigger`, and Lenis smooth scrolling.
   - Completely bounded within `.km-story-boundary` (`StoryViewport` slot portal) so interactive 3D visualizations respond to scroll, hover tilt, pointer drag, and simulation controls without ever obstructing downstream sections (`#crops` onward) and disable automatically under `prefers-reduced-motion: reduce`.
   - WebGL/GSAP/Lenis bundles are **strictly excluded** from `/farmer` and `/dashboard` client/server manifests (`BUNDLE_ISOLATION_OK`).
2. **KisanMitra Farmer Mobile PWA (`/[locale]/farmer`)**:
   - Mobile-first (`390px` responsive layout + 5-tab bottom navigation: `Home`, `My Farm`, `Scan`, `Calendar`, `Diary`) with zero horizontal overflow, dark/light high-contrast toggle, and offline Dexie sync.
3. **KisanMitra Expert & FPO Intelligence Dashboard (`/[locale]/dashboard`)**:
   - Desktop analytical workspace covering 14 integrated modules: Overview (`LeafletMap`, `Recharts` crop distribution, KPI stats), Farm Network, 9-Tab Farm Digital Twin (`FarmDetailTwin`), Climate Intelligence, Crop Health, Soil Intelligence, Irrigation Intelligence, Deterministic Farm Simulator (`Scenario A` vs `Scenario B`), Disease Surveillance (DBSCAN cluster map), Agricultural Calendar, Expert Cases split triage queue, Knowledge Library publisher, AI Agent Monitor (tool execution trace audit), Model Registry, and Impact Analytics Ledger.

---

## 4. Responsible AI & Anti-Fabrication Guarantees

Every generative or predictive boundary in KisanMitra enforces strict epistemic honesty:

- **No Synthetic Numbers**: Weather comes from live/cached Open-Meteo responses (`provider_unavailable` if unreachable); vision scores come strictly from the active `ConCaPlant-d76fe187` ONNX graph (`model_unavailable` if omitted); FAO-56 water volume deltas are exact algebraic computations in Python; and the Impact Ledger categorizes metrics transparently as **Estimated**, **Farmer-Reported**, or **Field-Verified** (`docs/MODEL_REGISTRY.md`, `docs/RESPONSIBLE_AI.md`).
- **Grounded Tool-Calling Agent (`backend/app/agents.py`)**: Farmer Q&A routes through read-only tools querying the plot's Digital Twin, weather snapshots, confirmed Soil Health Card measurements, and time-valid (`expires > today`) ICAR/IMD/FAO citations—preserving exact source URLs and review dates.
- **Explicit Demo Mode (`DEMO_MODE=true`)**: Hackathon or evaluation deployments use an isolated `DEMO_DATABASE_URL` and browser-scoped `km_demo_farmer` / `km_demo_expert` cookie pairs inside `Demo-*` organizations, keeping production accounts and databases untouched.

---

## 5. Multilingual Coverage Across 9 Indian Languages

KisanMitra renders unified localization across **English (`en`)**, **Marathi (`mr`)**, **Hindi (`hi`)**, **Gujarati (`gu`)**, **Punjabi (`pa`)**, **Kannada (`kn`)**, **Tamil (`ta`)**, **Telugu (`te`)**, and **Bengali (`bn`)** using script-matched web fonts (`Noto Sans Devanagari` + local WOFF2 subsets in `frontend/public/fonts/`), verified via Vitest catalog completeness assertions (`frontend/tests/refinements.test.ts`) and multi-viewport Playwright runs (`frontend/tests/refinements.spec.ts`).

---

## 6. Verification Traceability Matrix

| Verification Layer | Command | Verified Scope |
|---|---|---|
| **Backend Domain & API** | `cd backend && uv run python -m pytest -q` | Auth, org/owner isolation, ONNX triage, FAO-56 math, DBSCAN surveillance, weather reassessment, BHASHINI fallback, SSE events, and `DEMO_MODE` isolation. |
| **Frontend Catalog & Scoping** | `cd frontend && npm run test:unit` | All 9 locale dictionaries (`en, mr, hi, gu, pa, kn, ta, te, bn`), crop scope honesty, and demo query parameter scoping. |
| **Bundle & Type Integrity** | `cd frontend && npm run build` | TypeScript compilation, static/dynamic route builds, and strict exclusion of `three`/`gsap`/`lenis` from `/farmer` & `/dashboard`. |
| **Multi-Viewport Browser E2E** | `cd frontend && npm run test:e2e` | End-to-end farmer↔expert flows, offline PWA + Dexie sync, OCR verification, voice PCM capture/playback, reduced-motion non-WebGL mode, and `390×844` / `768×1024` / `1440×900` / `1920×1080` layout containment. |
