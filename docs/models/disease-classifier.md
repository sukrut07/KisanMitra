# Model Card — Disease Screening (`ConCaPlant-d76fe187`)

- **Model**: MobileNetV3 ONNX graph (`models/conc/model.onnx` + `models/conc/class_names.json`), resolved CWD-independently via `resolve_vision_model_path()` (`VISION_MODEL_PATH` setting / environment override) and reported safely via `get_model_readiness()` without exposing filesystem paths.
- **Origin**: Pinned revision `d76fe187be1c4c3a5474f835a7a70cd08c7ab085` installed via `ml/install_pilot_model.py` (PlantVillage 15-class subset).
- **Supported crops & classes**: Tomato (10 classes), Potato (3 classes), Bell pepper (2 classes). All other registered farm crops return `unsupported_crop`.
- **Gate & Safeguards**:
  - EXIF orientation normalization (`ImageOps.exif_transpose`) followed by brightness/contrast check (`stddev >= 8`, `18 <= mean <= 240`), otherwise `uncertain` with `reason: image_quality` and non-blocking low-sharpness `quality_warnings`.
  - Softmax confidence gate (`>= 0.85` and matching crop prefix), otherwise `uncertain` (`reason: low_confidence` or `crop_mismatch` with `predicted_crop_hint`), surfacing top candidates and `inference_ms`.
  - Every upload—preliminary, uncertain, unsupported, or `model_unavailable`—creates an observation case for human expert review and never issues autonomous pesticide dosages.
- **Demo Verification Assets**: 7 PlantVillage `test`-split samples (`Tomato___Early_blight`, `Tomato___Late_blight`, `Tomato___healthy`, `Potato___Early_blight`, `Potato___Late_blight`, `Pepper,_bell___Bacterial_spot`, `Pepper,_bell___healthy`), 1 unsupported crop (`onion-unsupported.jpg`), and 1 synthetic under-exposed quality fixture in `frontend/public/demo-crops/` (`manifest.json`). Observed CPU ONNX Runtime latency on tested demo runs: `4.1–6.9 ms`.
- **Limitations**: Trained on uniform laboratory leaf backgrounds (PlantVillage). Independent Maharashtra field validation on PlantDoc/local captures remains unverified, and physical smartphone camera/microphone hardware was not tested directly. Never treat preliminary output as a field diagnosis.
