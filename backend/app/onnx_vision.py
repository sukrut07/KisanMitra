"""Pilot crop screening adapter for the pinned 15-class ConCaPlant MobileNetV3 ONNX graph."""

from functools import lru_cache
from io import BytesIO
import json
import logging
from pathlib import Path
import time

from PIL import Image, ImageFilter, ImageOps, ImageStat

from .config import get_settings

VERSION = "ConCaPlant-d76fe187"
SOFTMAX_THRESHOLD = 0.85

CROP_PREFIXES = {
    "tomato": "Tomato_",
    "potato": "Potato___",
    "pepper": "Pepper__bell___",
}

SUPPORTED_CROPS = tuple(CROP_PREFIXES.keys())
BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent


def resolve_vision_model_path() -> str:
    """Resolve configured VISION_MODEL_PATH independent of current working directory."""
    raw = get_settings().vision_model_path.strip()
    if not raw:
        return ""
    candidate = Path(raw)
    if candidate.is_absolute() or candidate.exists():
        return str(candidate)
    for base in (BACKEND_DIR, REPO_ROOT):
        joined = (base / candidate).resolve()
        if joined.exists():
            return str(joined)
        stripped = Path(str(candidate).lstrip("./"))
        if str(stripped).startswith("..") and (REPO_ROOT / stripped.name).exists():
            return str((REPO_ROOT / stripped.name).resolve())
    fallback = (BACKEND_DIR / candidate).resolve()
    return str(fallback)


def format_condition_label(raw_label: str, crop: str) -> str:
    """Convert raw PlantVillage class label into canonical crop/condition slug."""
    prefix = CROP_PREFIXES[crop]
    condition = raw_label[len(prefix) :].strip("_").replace("__", " ").replace("_", " ").lower()
    return f"{crop}/{condition}"


def _infer_crop_from_label(raw_label: str) -> str | None:
    for crop, prefix in CROP_PREFIXES.items():
        if raw_label.startswith(prefix):
            return crop
    return None


@lru_cache(maxsize=1)
def session(path: str):
    import numpy as np
    import onnxruntime as ort

    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    runner = ort.InferenceSession(path, sess_options=opts, providers=["CPUExecutionProvider"])
    labels = json.loads(Path(path).with_name("class_names.json").read_text())
    if len(labels) != runner.get_outputs()[0].shape[-1]:
        raise ValueError("Class order does not match graph")
    input_meta = runner.get_inputs()[0]
    if list(input_meta.shape[1:]) != [3, 224, 224]:
        raise ValueError("Unexpected model input dimensions")
    probe = runner.run(None, {input_meta.name: np.zeros((1, 3, 224, 224), dtype=np.float32)})[0]
    if probe.shape != (1, len(labels)) or not np.isfinite(probe).all():
        raise ValueError("Model readiness inference failed")
    return runner, labels


def load_class_inventory(path: str) -> list[str]:
    """Read supported class names from the sidecar JSON if present."""
    p = Path(path)
    sidecar = p.with_name("class_names.json")
    try:
        labels = json.loads(sidecar.read_text())
        return labels if isinstance(labels, list) and all(isinstance(label, str) for label in labels) else []
    except (OSError, ValueError):
        return []


def get_model_readiness(path: str | None = None) -> dict:
    """Return runtime readiness diagnostics for the pinned ONNX screening graph."""
    resolved = path if path is not None else resolve_vision_model_path()
    classes = load_class_inventory(resolved) if resolved else []
    configured = bool(resolved and Path(resolved).exists() and len(classes) > 0)
    loaded = False
    provider = None
    input_shape = None
    if configured:
        try:
            runner, verified_labels = session(resolved)
            providers = runner.get_providers()
            provider = providers[0] if providers else "CPUExecutionProvider"
            input_shape = list(runner.get_inputs()[0].shape)
            loaded = len(verified_labels) == len(classes)
        except Exception:
            loaded = False
    return {
        "version": VERSION,
        "configured": configured,
        "loaded": loaded,
        "provider": provider,
        "input_shape": input_shape,
        "supported_crops": list(SUPPORTED_CROPS),
        "class_count": len(classes),
        "labels": classes,
        "threshold": SOFTMAX_THRESHOLD,
    }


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

        t0 = time.perf_counter()
        runner, labels = session(path)
        im = ImageOps.exif_transpose(Image.open(BytesIO(data))).convert("RGB")
        luma = im.convert("L")
        gray = ImageStat.Stat(luma)
        edge_std = ImageStat.Stat(luma.filter(ImageFilter.FIND_EDGES)).stddev[0]
        quality_warnings: list[str] = []
        if gray.stddev[0] < 8 or gray.mean[0] < 18 or gray.mean[0] > 240:
            return {
                "status": "uncertain",
                "reason": "image_quality",
                "version": VERSION,
                "quality_warnings": ["Exposure or contrast outside valid screening range"],
                "limitations": "Image exposure or contrast is outside screening bounds; capture a clear leaf photo in daylight.",
            }
        if edge_std < 9.0:
            quality_warnings.append("Soft focus or low leaf edge detail detected")
        if gray.mean[0] < 55:
            quality_warnings.append("Low ambient brightness; brighter natural light improves clarity")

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
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        if not np.all(np.isfinite(scores)):
            return {"status": "uncertain", "version": VERSION, "inference_ms": elapsed_ms}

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
        predicted_crop = _infer_crop_from_label(label)
        if scores[idx] < SOFTMAX_THRESHOLD or not label.startswith(prefix):
            if predicted_crop and predicted_crop != normalized_crop:
                quality_warnings.append(
                    f"Top raw model activation matched {predicted_crop} rather than selected crop ({normalized_crop})"
                )
            return {
                "status": "uncertain",
                "reason": "crop_mismatch" if (predicted_crop and predicted_crop != normalized_crop) else "low_confidence",
                "version": VERSION,
                "confidence": round(float(scores[idx]), 4),
                "threshold": SOFTMAX_THRESHOLD,
                "inference_ms": elapsed_ms,
                "predicted_crop_hint": predicted_crop,
                "top_candidates": top_candidates,
                "quality_warnings": quality_warnings,
                "limitations": "Laboratory-trained PlantVillage model may misclassify field lighting, mixed symptoms, or unseen conditions. Escalated for expert review.",
            }

        return {
            "status": "preliminary",
            "label": format_condition_label(label, normalized_crop),
            "confidence": float(scores[idx]),
            "threshold": SOFTMAX_THRESHOLD,
            "inference_ms": elapsed_ms,
            "top_candidates": top_candidates,
            "quality_warnings": quality_warnings,
            "version": VERSION,
            "limitations": "Preliminary leaf screening only (PlantVillage benchmark domain). Always confirm with an agricultural expert before chemical intervention.",
        }
    except Exception as exc:
        logging.getLogger(__name__).warning("Vision runtime unavailable (%s)", type(exc).__name__)
        return {"status": "model_unavailable"}
