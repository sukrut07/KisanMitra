# Known Limitations

1. **Vision Model Domain**: `ConCaPlant-d76fe187` is trained on PlantVillage laboratory leaf images for `tomato`, `potato`, and `pepper` only. Independent field accuracy on Maharashtra farm captures has not yet been benchmarked.
2. **Local OCR Language Packs**: System `tesseract` locally includes `eng`, `osd`, and `snum`; `mar` and `hin` traineddata are absent locally, causing Hindi/Marathi OCR uploads to return `language_unavailable` with manual verification fallback.
3. **Speech Providers**: `BHASHINI_*`, `GROQ_API_KEY`, and `GEMINI_API_KEY` are not provisioned in source control; voice falls back cleanly to browser Web Speech APIs where supported, and assistant intent classification defaults to deterministic multilingual keywords.
4. **Physical Mobile Hardware**: Camera capture, microphone permissions, and native Android/iOS PWA install flows require a trusted HTTPS origin on a physical device; local CI tests use Chromium viewport emulation.
5. **Soil & Irrigation Scope**: FAO-56 scenario comparisons exclude soil moisture carry-over and deep percolation; unverified soil measurements never generate fertilizer prescriptions.
6. **Future P2 Modules**: Sentinel-2 satellite vegetation indices and AgriSense IoT telemetry are architectural roadmap items only and are not simulated.
