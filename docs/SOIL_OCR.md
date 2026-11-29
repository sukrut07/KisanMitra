# Soil Health Card OCR (`backend/app/soil.py`)

- **Supported Inputs**: First-page PDF (rendered cleanly via `pypdfium2` up to 1800px) and JPEG/PNG/WebP images up to 5 MB.
- **OCR Engine**: System `tesseract` binary (`--psm 6`) checked at runtime.
  - When `tesseract` is missing -> returns `status="ocr_unavailable"`.
  - When locale language data (`eng`, `hin`, `mar`) is absent in tessdata -> returns `status="language_unavailable"` (on this local machine, `eng` is installed while `hin`/`mar` tessdata are absent, honestly falling back to manual entry).
- **Mandatory Human Verification**: Extracted values (`pH`, `EC`, `OC`, `N`, `P`, `K`, `Zn`, `Fe`, `B`, `Mn`, `Cu`, `S`) remain unconfirmed drafts (`confirmed=False`) until the farmer reviews values, printed units, lab source, and test date and submits `/soil/confirm`.
- **Unit Integrity**: Missing units are rejected (`422`) for non-pH parameters; units are never silently converted.
