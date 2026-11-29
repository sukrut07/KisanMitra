"""Reproduce screening checks on the attributed sample manifest."""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from app.intelligence import clean_photo, screen
from app.onnx_vision import get_model_readiness

if __name__ == "__main__":
    readiness = get_model_readiness()
    if not readiness["loaded"]:
        raise SystemExit("Configure VISION_MODEL_PATH and install the vision runtime.")
    results = []
    with (ROOT / "ml/datasets/manifest.csv").open() as handle:
        for row in csv.DictReader(handle):
            relative = row["asset_path"]
            path = ROOT / ("frontend/public" + relative if relative.startswith("/") else relative)
            result = screen(clean_photo(path.read_bytes()), row["crop"])
            results.append({
                "sample": row["sample_id"], "purpose": row["purpose"],
                "dataset_label": row["expected_dataset_label"],
                "status": result["status"], "prediction": result.get("label"),
                "score": result.get("confidence"), "reason": result.get("reason"),
                "inference_ms": result.get("inference_ms"),
            })
    print(json.dumps({"readiness": readiness, "samples": results}, indent=2))
