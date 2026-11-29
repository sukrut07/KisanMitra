# AI Architecture

KisanMitra separates deterministic numerical agronomy from ML inference and optional LLM synthesis:
1. **Computer Vision (`onnx_vision.py`, `ml/train.py`)**: ConCaPlant MobileNetV3 ONNX graph screens `tomato`, `potato`, and `pepper` foliage after image quality checks. Uncertain predictions and unsupported crops escalate to human experts.
2. **Deterministic Agronomy (`agronomy.py`, `intelligence.py`, `twin.py`, `surveillance.py`)**: FAO-56 water math, stage calendars, weather reassessments, rotation scoring, and Haversine DBSCAN clustering run exclusively in deterministic Python.
3. **Controlled Agent Harness (`agents.py`)**: Classifies question intent via optional Groq/Gemini or deterministic multilingual keywords, executes read-only farm/climate/soil/RAG nodes, and records sanitized traces.
4. **Voice Abstraction (`voice.py`)**: Wraps BHASHINI ASR/TTS endpoints server-side and returns explicit `provider_unavailable` when unconfigured so UI safely falls back to Web Speech / text input.
