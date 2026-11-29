# Model Registry

Exposed live via `GET /api/v1/models` and `GET /api/v1/public/models-summary`:

1. **`ConCaPlant-d76fe187`** (`MobileNetV3 ONNX`, `models/conc/model.onnx`):
   - Supported crops: `tomato`, `potato`, `pepper` (15 classes in `models/conc/class_names.json`).
   - Threshold gate: `>= 0.85` softmax probability + matching declared crop prefix; otherwise `uncertain` with top 3 differential candidates.
2. **`FAO-56-v1`** (Deterministic Python):
   - Supported crops: all 8 catalog crops (`tomato`, `potato`, `pepper`, `onion`, `soybean`, `wheat`, `rice`, `maize`).
