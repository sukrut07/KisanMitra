# ADR 0001 — Modular Monolith Backend

- **Date**: 2026-11-29
- **Status**: Accepted
- **Context**: KisanMitra connects mobile farmers, desktop FPO experts, weather caching, deterministic agronomy, OCR, vision triage, and agent orchestration under tight hackathon and rural deployment reliability constraints.
- **Decision**: Maintain a single FastAPI modular monolith (`backend/app/`) organized by domain modules (`security.py`, `agronomy.py`, `twin.py`, `surveillance.py`, `agents.py`, `voice.py`, `records.py`, `routes_v2.py`, `onnx_vision.py`) sharing one SQLAlchemy/Alembic database.
- **Alternatives considered**: Separate microservices for vision, agents, and weather.
- **Advantages**: Single transaction boundary (e.g., observation + screening + alert + event created atomically), zero inter-service RPC latency, single container/process local startup.
- **Trade-offs**: Optional heavy training (`torch`, `torchvision`) stays decoupled in `ml/train.py` and optional runtime `onnxruntime` stays behind `vision` extra.
- **Review conditions**: Extract worker queues if concurrent image/PDF OCR throughput exceeds single-node CPU limits.
