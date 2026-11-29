# Three.js Architecture

- **Single Canvas Guarantee**: `FarmCanvas.tsx` mounts at most ONE React Three Fiber `<Canvas>` across the marketing route, dynamically imported with `ssr: false`.
- **Scene Graph (`components/three/`)**:
  - `FarmIsland.tsx`: Root transform group applying subtle idle float and pointer-responsive yaw.
  - `CropInstances.tsx`: `InstancedMesh` rendering ~2,800 contoured crop blades with wind sway modulated by `climateRain`.
  - `SoilLayers.tsx`: Three stratified meshes (`Topsoil`, `Subsoil`, `Bedrock`) + 120 embedded `InstancedMesh` stones + translucent `MoistureZone` cylinder separating vertically on `soilExplode`.
  - `RootSystem.tsx`: `LineSegments` branching along the island margin and soil depth.
  - `ClimateEffects.tsx` & `RainParticles.tsx`: Animated cloud meshes and 220 instanced raindrop streaks toggled by scroll or dry/monsoon buttons.
  - `CameraRig.tsx` & `SceneLighting.tsx`: Mutable-ref camera interpolation and sun-to-overcast lighting transition.
- **Resource & Lifecycle Safety**: Explicit `.dispose()` cleanup on geometries/materials, `webglcontextlost` handler falling back to `SceneFallback.tsx`, visibility-based pausing (`IntersectionObserver` + `document.hidden`), and DPR capped (`1.0–1.6`).
- **Route Isolation**: Zero `three`, `@react-three/fiber`, or `@react-three/drei` imports exist inside `/[locale]/farmer` or `/[locale]/dashboard`.
