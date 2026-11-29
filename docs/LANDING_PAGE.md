# Landing Page Specification

The public site (`/` and `/[locale]`) uses an editorial dark-forest and warm-ivory composition across 11 structured sections:
1. **Hero (`HeroSection.tsx`)**: Full-viewport field photography, oversized `KISANMITRA` serif display headline (`Cormorant Garamond`), primary Farmer App / Explore CTAs, and living 3D farm island.
2. **Beneath the Surface (`SoilStorySection.tsx`)**: 6 interactive strata (`Crop canopy`, `Root zone`, `Soil structure`, `Moisture availability`, `Organic matter`, `Environmental exposure`) synced to exploded 3D soil layers.
3. **Climate-to-Action (`ClimateStorySection.tsx`)**: Educational Dry vs Monsoon simulation paired with an optional live Open-Meteo forecast preview (`/api/v1/public/weather-preview`).
4. **Crop Intelligence (`CropIntelligenceSection.tsx`)**: Multi-angle observation triage preview connected to `/api/v1/public/models-summary`.
5. **Radial Crop Explorer (`CropExplorer.tsx`)**: Circular photographic/botanical wheel + keyboard-accessible list covering 8 crops (`Tomato`, `Potato`, `Bell pepper`, `Onion`, `Soybean`, `Wheat`, `Rice`, `Maize`), explicitly separating Vision + Advisory vs Advisory-only crops.
6. **Digital Farm State (`FarmStateSection.tsx`)**: Clearly labeled illustrative Maharashtra farm profile layers.
7. **Mobile-First PWA Showcase (`MobileShowcase.tsx`)**: Interactive trilingual screen preview.
8. **Desktop Intelligence Showcase (`DashboardShowcase.tsx`)**: End-to-end Farmer -> Screening -> Expert -> Farmer pipeline preview.
9. **Measurable Impact Framework (`ImpactSection.tsx`)**: Transparent metrics definitions without fabricated statistics.
10. **Agricultural Knowledge (`KnowledgeSection.tsx`)**: Direct links to FAO-56, IMD Agromet, and ICAR references.
11. **Final CTA & Footer (`Footer.tsx`)**: Links to authenticated workspaces, marketing sub-pages, and monumental wordmark.
