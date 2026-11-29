# System Architecture

KisanMitra 2.0 operates as a unified agricultural decision-support ecosystem connecting three specialized Next.js 16 frontend surfaces to a single FastAPI modular monolith and relational database.

```mermaid
flowchart LR
    Public["Public Website (/ + /[locale]/...)<br/>R3F + GSAP ScrollTrigger"]
    Farmer["Farmer Mobile PWA (/[locale]/farmer)<br/>Dexie IndexedDB + Camera + Voice"]
    Expert["Intelligence Dashboard (/[locale]/dashboard)<br/>Recharts + Leaflet + Case Queue"]

    Proxy["Next.js Same-Origin Proxy (/api/v1/*)"]
    API["FastAPI Modular Monolith<br/>Auth · Farms · Twin · Climate · Vision · OCR · Agents · SSE"]
    DB[("SQLite / PostgreSQL<br/>Alembic Managed")]
    OpenMeteo["Open-Meteo API"]
    ONNX["ONNX Runtime / PyTorch<br/>ConCaPlant Vision"]
    VoiceLLM["Optional Providers<br/>BHASHINI · Groq · Gemini"]

    Public -->|Optional live preview / links| Proxy
    Farmer -->|Session Cookie + JSON/Multipart| Proxy
    Expert -->|Session Cookie + SSE + JSON| Proxy
    Proxy --> API
    API --> DB
    API --> OpenMeteo
    API --> ONNX
    API --> VoiceLLM
```

## Architectural Separation

| Experience | Routes | Stack & Bundle Boundaries | Primary Responsibility |
|---|---|---|---|
| **Marketing Website** | `/`, `/[locale]/technology`, `/[locale]/crops`, `/[locale]/features`, `/[locale]/impact`, `/[locale]/for-farmers`, `/[locale]/for-organizations`, `/[locale]/about` | Next.js + React Three Fiber + Drei + GSAP ScrollTrigger + Lenis | Scroll-driven 3D storytelling, editorial education, crop explorer |
| **Farmer Application** | `/[locale]/farmer` | Next.js + Dexie.js IndexedDB + Service Worker + lightweight Canvas waveform | Offline-capable mobile capture, diary, OCR confirmation, voice, alerts |
| **Intelligence Dashboard** | `/[locale]/dashboard` | Next.js + Recharts + Leaflet + analytical tables | FPO/expert overview, surveillance clusters, case review, simulator |
| **Backend API** | `/api/v1/*` | FastAPI + SQLAlchemy 2 + Alembic + Pydantic v2 | Auth, ownership/org scoping, FAO-56 math, climate-to-action, surveillance |
| **ML & Agents** | `ml/`, `models/`, `backend/app/` | ONNX Runtime (`ConCaPlant-d76fe187`), PyTorch training pipeline, deterministic agent workflow | Preliminary image triage, grounded RAG retrieval, verifiable traces |

## Strict Isolation & Security Boundaries

1. **Bundle isolation**: Marketing routes load the single dynamic Three.js WebGL canvas (`FarmCanvas`) and GSAP timelines via dynamic client imports. `/[locale]/farmer` and `/[locale]/dashboard` never import `three`, `@react-three/fiber`, `@react-three/drei`, `gsap`, or marketing textures.
2. **Same-origin proxy**: All browser API calls route through `/api/v1/*` (`next.config.mjs` rewrite to `API_ORIGIN`). Authentication relies on `HttpOnly`, `SameSite=Strict` `km_session` cookies rather than URL tokens.
3. **Farm & organization scoping**: Every farmer query filters `farms.owner == user.id`. Every expert query filters `users.org == user.org`. Binary crop photos and soil documents are served strictly through authenticated endpoints with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
4. **Real-time synchronization**: Domain mutations append rows to `farm_events`, evaluate smart alerts and dynamic calendar reassessments, and stream updates over authenticated Server-Sent Events (`/api/v1/events/stream`) with automatic polling fallback.
