# Model Training (`ml/train.py`)

`ml/train.py` trains an EfficientNet-B0 classifier from a group-split CSV manifest (`path,label,group,split`):
- Validates splits (`train`, `val`, `test`, `field`), blocks cross-split pixel duplicates and group leakage.
- Performs validation temperature scaling and evaluates separate `test` and `field` accuracy, coverage at threshold, NLL, and confusion matrices.
- Exports TorchScript checkpoint + JSON sidecar (`labels`, `crops`, `temperature`, `threshold`, `version`, `evaluation`, `manifest_sha256`).
- Run via `uv run --python 3.12 --with torch --with torchvision --with pillow python ml/train.py data/manifest.csv models/tomato.pt --version pilot-1`.
