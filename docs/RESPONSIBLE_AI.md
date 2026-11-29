# Responsible AI Safeguards

1. **No Fabricated Predictions**: Zero mock confidence scores, disease severity numbers, NPK soil estimates, weather forecasts, or yield savings.
2. **Preliminary vs Confirmed**: Vision outputs from `ConCaPlant-d76fe187` explicitly carry `preliminary` or `uncertain` status, display limitations, and escalate every observation to a human expert.
3. **Surveillance Caution**: Unreviewed DBSCAN spatial clusters remain `monitoring_symptom_cluster` until expert review (`expert_verified_cluster`).
4. **Prompt Injection Isolation**: Retrieved RAG passages pass through `sanitize_untrusted_excerpt` and never alter tool permissions or deterministic calculations.
5. **Provider Resilience**: If Groq, Gemini, BHASHINI, Open-Meteo, or ONNX runtimes are unconfigured or unreachable, deterministic agronomy, calendar, water math, and expert workflows remain usable with explicit unavailable notices.
