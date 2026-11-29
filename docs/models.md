# Dataset registry and preliminary model card

| Source | Intended use | Provenance |
|---|---|---|
| PlantVillage, color images | Train, validate, internally test by physical leaf group. Preserve the source test partition. | Mohanty, Hughes and Salathé. The [dataset card](https://huggingface.co/datasets/mohanty/PlantVillage) lists CC BY-SA 3.0. |
| Cropped PlantDoc | Independent field-image evaluation after expert label alignment | Singh et al. supply a [license and attribution](https://github.com/pratikkayal/PlantDoc-Dataset) under CC BY 4.0. |
| Open-Meteo forecast | Latest forecast by coordinates with retrieval time and provider link | [Variable definitions and attribution](https://open-meteo.com/en/docs) |
| FAO-56 | Crop coefficient formulation for the scenario calculator | [FAO Irrigation and Drainage Paper 56](https://www.fao.org/4/X0490E/x0490e00.htm) |

## Preparing a model

Select supported crop/condition pairs common to training and independent field material. Begin with tomato. Create a CSV with columns **path,label,group,split**. Paths are relative to the CSV, canonical labels use crop/condition (e.g. tomato/healthy), and group identifies the original leaf or field capture series. Assign complete groups to train, val, test or field. Manually group visually near-identical images and retain dataset revision, attribution and original labels with the manifest. The loader rejects corrupt images, cross-split pixel duplicates, conflicting labels and group leakage. It deduplicates exact within-split matches. Automated perceptual matching is pending.

From the repository root, with Python 3.12 and uv:

```sh
uv run --python 3.12 --with torch --with torchvision --with pillow python ml/train.py data/manifest.csv models/tomato.pt --version pilot-1
```

The script downloads ImageNet initialization on first use, trains EfficientNet-B0 on CUDA, Apple MPS or CPU, selects temperature on validation data and exports TorchScript plus a JSON sidecar with label order, version, manifest hash, threshold and separate test/field results. Record package versions, source revisions and group assignment with each run. Review confusion matrices, class support, coverage and field performance before installing a checkpoint. The default threshold is provisional.

Set VISION_MODEL_PATH to the absolute .pt path, install matching torch and torchvision in the backend environment and restart. Only load operator-controlled artifacts. The adapter screens against the active crop and refers every submitted image for human review. Softmax thresholding cannot establish reliable out-of-distribution detection. Mixed infections, non-leaf images, lighting differences and unseen conditions need external evaluation.

## Current evaluation status

The repository contains no licensed local training manifest, trained classifier or measured field accuracy. The image-validation and model-unavailable referral paths were exercised. The training and checkpoint-serving paths require independent verification with actual images and artifacts.
