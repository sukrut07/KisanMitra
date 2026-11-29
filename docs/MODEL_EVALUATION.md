# Model Evaluation

- **Pilot ONNX Checkpoint (`models/conc/model.onnx`)**: Verified executing locally in `onnxruntime 1.32.0` against synthetic texture test images in `backend/tests/test_v2_features.py` (confirming `tomato` inference returns `ConCaPlant-d76fe187` and `onion` returns `unsupported_crop`).
- **Pending Verification**: Real-world Maharashtra field accuracy on independent cropped PlantDoc or farmer-captured imagery has **not** yet been measured; therefore all vision outputs remain strictly preliminary and route to human expert review.
