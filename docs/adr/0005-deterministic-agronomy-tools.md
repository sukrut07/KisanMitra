# ADR 0005 — Deterministic Agronomy & FAO-56 Services

- **Date**: 2026-11-29
- **Status**: Accepted
- **Context**: LLMs can hallucinate irrigation volumes, crop coefficients, or pesticide dosages, creating severe agricultural and financial risk.
- **Decision**: Keep all water demand math (`ETc = ET0 × Kc`), scenario comparisons, growth stage calendars, Soil Health Card unit validation, rotation rules, and Haversine DBSCAN clustering inside deterministic Python services (`agronomy.py`, `intelligence.py`, `twin.py`, `surveillance.py`). LLMs may only classify intents or synthesize explanations from verified outputs.
- **Alternatives considered**: Prompting an LLM to compute irrigation litres or prescribe fertilizer quantities directly.
- **Advantages**: Reproducible, unit-tested numerical outputs; offline/provider-unavailable resilience when `GROQ_API_KEY` or `GEMINI_API_KEY` is absent.
- **Trade-offs**: Stage schedules and rotation rules require explicit agronomist maintenance in code/catalog rather than open-ended generation.
- **Review conditions**: Validate district-specific `Kc` curves with Maharashtra KVK agronomists prior to regional production rollout.
