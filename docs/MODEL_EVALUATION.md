# Model evaluation

On 2026-11-29 the checksum-verified ConCaPlant MobileNetV3 graph ran on ONNX Runtime's CPU provider. The loader checks the 3 × 224 × 224 input and runs a finite-output probe before advertising readiness. The adapter uses ImageNet-normalized RGB, a 224-pixel center crop and softmax over 15 logits. The pilot threshold is 0.85. The class inventory includes ten tomato, three potato and two bell-pepper labels.

| Input | Route | Observed output |
|---|---|---|
| PlantVillage tomato early blight | Browser upload over HTTPS, including JPEG normalization | Tomato early blight, 91.0% top model score on desktop and phone |
| PlantVillage potato late blight | Direct inference on original image | Potato late blight, 93.9% |
| PlantVillage pepper bacterial spot | Direct inference on original image | Bell pepper bacterial spot, 93.2% |
| PlantVillage healthy pepper | Direct inference on original image | Healthy pepper, 90.6% |
| Onion plot | Screening service | Unsupported crop |
| Underexposed leaf fixture | Screening service | Uncertain, image quality |
| Non-plant calibration grid | Normalized image | Uncertain, top score 18.9% |

Direct inference on seven original PlantVillage images took 2.88–11.09 ms on this machine. These are individual observations, excluding upload and review time.

## PlantDoc field-image check

Two images from the pinned Cropped PlantDoc test split were held out from the demo gallery. Their SHA-256 hashes differ from all demo assets. Model training records are insufficient to rule out historical training overlap. Both images went through the same server-side image cleaning as uploads.

| Dataset label | Accepted prediction | Highest raw score | Inference time |
|---|---|---:|---:|
| Tomato early blight | Abstained | 48.2% | 6.15 ms |
| Potato late blight | Abstained | 62.6% | 5.14 ms |

In this two-image check, the confusion counts were one abstention per true class, coverage was 0/2 and abstention was 2/2. Recall counting abstentions as misses was 0/1 for each class. Precision among issued predictions and conditional macro-F1 are undefined because no label was issued. These two field examples do not establish Maharashtra field accuracy. No retraining or threshold calibration was performed. Verified farm diagnosis still requires expert review.

The public gallery contains 14 images. Source references, upstream revisions where known, attribution, intended use and SHA-256 hashes for the gallery and the two field examples are in [the dataset manifest](../ml/datasets/manifest.csv). The original PlantVillage publisher lists CC BY-SA 3.0. The seven original mirror samples retain that attribution. [PlantVillage](https://huggingface.co/datasets/mohanty/PlantVillage) · [PlantDoc](https://github.com/pratikkayal/PlantDoc-Dataset)

## Reproducible sample checks

Run `VISION_MODEL_PATH=../models/conc/model.onnx uv run python ../ml/evaluate_pilot.py` from `backend/`. On 2026-11-29 all 11 labeled PlantVillage demo samples produced matching preliminary labels after server image normalization. The onion control returned unsupported, the dark control failed image quality, and the geometric control abstained. Both PlantDoc examples abstained. These checks establish pipeline behavior on the bundled samples. A reviewed, representative training and validation corpus remains required for field-ready accuracy. The existing weights and threshold were retained.
