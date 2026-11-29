# Language Support (`en`, `mr`, `hi`)

- **Locales**: English (`en`), Marathi (`mr`), and Hindi (`hi`) across landing page, marketing sub-pages, Farmer PWA, and Intelligence Dashboard.
- **Dictionaries**: `frontend/messages/{en,mr,hi}.json`, `frontend/app/strings.ts`, `frontend/data/marketingContent.ts`, and `backend/app/data/knowledge_catalog.json`.
- **Typography**: `Noto Sans Devanagari` loaded via `next/font/google` (`--font-devanagari`) with generous line-height (`>= 1.45`) so Devanagari matras never clip.
- **Scientific Terms**: Latin binomials (`Solanum lycopersicum`, `Glycine max`) and chemical symbols (`pH`, `EC`, `ET₀`, `Kc`) remain untranslated across locales.

The public language selectors navigate to the matching locale URL and preserve the current article. Reloading a localized URL restores its language. Public article headings, summaries and cards, crop seasons and durations, and farmer notification preferences follow the selected locale. Farmer-entered notes, expert replies, source passages and some provider or technical labels retain their original language.
