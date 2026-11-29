# Agent Harness (`backend/app/agents.py`)

`run_farm_agent` executes a deterministic, typed node workflow on `POST /api/v1/farms/{fid}/ask`:

1. `farm_context_node`: Loads farm record and active crop cycle + `compute_crop_stage` (`DAS`, `Kc`).
2. `classify_intent`: Routes to optional Groq (`GROQ_API_KEY` + `GROQ_MODEL`), optional Gemini (`GEMINI_API_KEY`), or local keyword fallback (`weather`, `water`, `crop`, `review`, `soil`, `unknown`).
3. Domain Nodes (`climate_node`, `irrigation_math_node`, `soil_intelligence_node`, `expert_case_node`, `crop_stage_node`).
4. `agronomy_rag_node`: Queries `retrieve_passages` filtered by `locale`, `crop`, `district`, `stage`, and `reviewed <= today <= expires`.
5. `verification_node`: Assigns `uncertainty` (`low` / `moderate` / `high`) and enforces citation or `refer_to_expert` trace termination.
6. `communication_node`: Returns grounded answer, source URL/label, evidence list, and stores trace in `agent_runs`.
