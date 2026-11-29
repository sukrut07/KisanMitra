# Farmer Mobile PWA (`/[locale]/farmer`)

Designed for low-bandwidth outdoor use on mobile devices (`390×844` responsive baseline) with zero 3D/GSAP dependencies.

- **Bottom Navigation**: `Home`, `My Farm`, `Scan`, `Calendar`, `Diary` plus secondary tabs (`Water planner`, `Soil health cards`, `Alerts`, `Farm history`, `Settings`).
- **Home**: Active farm selector, crop stage badge (DAS + FAO-56 `Kc`), unread smart alerts banner, Open-Meteo 7-day forecast with `Save advisory offline`, contextual ask assistant, and pending field tasks.
- **Smart Crop Scanner (`Observations`)**: Multi-angle file/camera capture (primary leaf, whole plant, fruit/stem, surrounding field), live preview, EXIF stripping, quality gate, preliminary ONNX screening (where supported), and mandatory expert referral.
- **Soil Health Card Reader (`Soil`)**: PDF/image upload via `pypdfium2` + Tesseract (`eng` local; explicit fallback when `mar`/`hin` tessdata unavailable), editable measurements, strict unit retention, and confirmation form.
- **Voice-Based Diary (`Diary` + `VoiceRecorder`)**: Canvas waveform dictation, BHASHINI backend adapter / Web Speech fallback, keyword activity pre-fill requiring explicit confirmation, and Dexie IndexedDB + `localStorage` offline queue.
