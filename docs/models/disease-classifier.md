# Model Card — Disease Screening (`ConCaPlant-d76fe187`)

- **Model**: MobileNetV3 ONNX graph (`models/conc/model.onnx` + `models/conc/class_names.json`).
- **Origin**: Pinned revision `d76fe187be1c4c3a5474f835a7a70cd08c7ab085` installed via `ml/install_pilot_model.py` (PlantVillage 15-class subset).
- **Supported crops & classes**: Tomato (10 classes), Potato (3 classes), Bell pepper (2 classes). All other crops return `unsupported_crop`.
- **Gate & Safeguards**:
  - Image brightness/contrast check (`stddev >= 8`, `18 <= mean <= 240`), otherwise `uncertain (image_quality)`.
  - Softmax confidence gate (`>= 0.85` and matching crop prefix), otherwise `uncertain` with top 3 candidates surfaced.
  - Every upload—preliminary or uncertain—creates an observation case for human expert review.
- **Limitations**: Trained on uniform laboratory leaf backgrounds (PlantVillage). Independent Maharashtra field validation on PlantDoc/local captures remains unverified. Never treat preliminary output as a field diagnosis.
