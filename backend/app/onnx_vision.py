"""Pilot crop screening adapter for the pinned 15-class ConCaPlant MobileNetV3 ONNX graph."""

from functools import lru_cache
from io import BytesIO
import json
import logging
from pathlib import Path

from PIL import Image, ImageOps, ImageStat

VERSION = "ConCaPlant-d76fe187"

CROP_PREFIXES = {
    "tomato": "Tomato_",
    "potato": "Potato___",
    "pepper": "Pepper__bell___",
}

SUPPORTED_CROPS = tuple(CROP_PREFIXES.keys())


def format_condition_label(raw_label: str, crop: str) -> str:
    """Convert raw PlantVillage class label into canonical crop/condition slug."""
    prefix = CROP_PREFIXES[crop]
    condition = raw_label[len(prefix) :].strip("_").replace("__", " ").replace("_", " ").lower()
    return f"{crop}/{condition}"


@lru_cache(maxsize=1)
def session(path: str):
    import onnxruntime as ort

    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    runner = ort.InferenceSession(path, sess_options=opts, providers=["CPUExecutionProvider"])
    labels = json.loads(Path(path).with_name("class_names.json").read_text())
    if len(labels) != runner.get_outputs()[0].shape[-1]:
        raise ValueError("Class order does not match graph")
    return runner, labels


def load_class_inventory(path: str) -> list[str]:
    """Read supported class names from the sidecar JSON if present."""
    p = Path(path)
    sidecar = p.with_name("class_names.json")
    if sidecar.exists():
        return json.loads(sidecar.read_text())
    return []


def predict(path: str, data: bytes, crop: str) -> dict:
    """Screen a field image against supported classes for the farm's active crop."""
    normalized_crop = crop.strip().lower()
    if normalized_crop not in CROP_PREFIXES:
        return {
            "status": "unsupported_crop",
            "version": VERSION,
            "supported_crops": list(SUPPORTED_CROPS),
            "limitations": "Current ONNX pilot checkpoint covers tomato, potato, and bell pepper foliage only.",
        }
    try:
        import numpy as np

        runner, labels = session(path)
        im = Image.open(BytesIO(data)).convert("RGB")
        gray = ImageStat.Stat(im.convert("L"))
        if gray.stddev[0] < 8 or gray.mean[0] < 18 or gray.mean[0] > 240:
            return {
                "status": "uncertain",
                "reason": "image_quality",
                "version": VERSION,
                "limitations": "Image exposure or contrast is outside screening bounds; capture a clear leaf photo in daylight.",
            }

        size = runner.get_inputs()[0].shape[-1]
        im = ImageOps.fit(im, (256, 256), method=Image.Resampling.BILINEAR)
        offset = (256 - size) // 2
        arr = np.asarray(im.crop((offset, offset, offset + size, offset + size)), dtype=np.float32) / 255.0
        arr = (arr - np.array([0.485, 0.456, 0.406], dtype=np.float32)) / np.array(
            [0.229, 0.224, 0.225], dtype=np.float32
        )
        logits = runner.run(None, {runner.get_inputs()[0].name: arr.transpose(2, 0, 1)[None]})[0][0]
        weights = np.exp(logits - logits.max())
        scores = weights / weights.sum()
        if not np.all(np.isfinite(scores)):
            return {"status": "uncertain", "version": VERSION}

        prefix = CROP_PREFIXES[normalized_crop]
        crop_indices = [i for i, lbl in enumerate(labels) if lbl.startswith(prefix)]
        sorted_crop = sorted(crop_indices, key=lambda i: float(scores[i]), reverse=True)
        top_candidates = [
            {
                "label": format_condition_label(labels[i], normalized_crop),
                "score": round(float(scores[i]), 4),
            }
            for i in sorted_crop[:3]
        ]

        idx = int(scores.argmax())
        label = labels[idx]
        if scores[idx] < 0.85 or not label.startswith(prefix):
            return {
                "status": "uncertain",
                "version": VERSION,
                "top_candidates": top_candidates,
                "limitations": "Laboratory-trained PlantVillage model may misclassify field lighting, mixed symptoms, or unseen conditions. Escalated for expert review.",
            }

        return {
            "status": "preliminary",
            "label": format_condition_label(label, normalized_crop),
            "confidence": float(scores[idx]),
            "top_candidates": top_candidates,
            "version": VERSION,
            "limitations": "Preliminary leaf screening only (PlantVillage benchmark domain). Always confirm with an agricultural expert before chemical intervention.",
        }
    except Exception as exc:
        logging.getLogger(__name__).warning("Vision runtime unavailable (%s)", type(exc).__name__)
        return {"status": "model_unavailable"}
