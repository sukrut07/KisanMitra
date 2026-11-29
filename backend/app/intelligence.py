from datetime import date, datetime, timezone
from functools import lru_cache
from io import BytesIO
import json
import math
import os
from pathlib import Path
from typing import Literal

import httpx
from fastapi import HTTPException
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field

FAO = "https://www.fao.org/4/X0490E/x0490e00.htm"
WEATHER = "https://open-meteo.com/en/docs"
cache = {}


class Scenario(BaseModel):
    area: float = Field(gt=0, le=100000)
    unit: Literal["acre", "ha", "m2"] = "acre"
    et0: float = Field(ge=0, le=50)
    kc: float = Field(ge=0, le=3)
    rain: float = Field(ge=0, le=1000)
    efficiency: float = Field(gt=0, le=1)

    def calculate(self):
        area_m2 = self.area * {"acre": 4046.8564224, "ha": 10000, "m2": 1}[self.unit]
        deficit = max(0, self.et0 * self.kc - self.rain)
        return {
            "deficit_mm": deficit,
            "litres": round(area_m2 * deficit / self.efficiency),
            "source": FAO,
        }


def forecast(lat, lon):
    key = (lat, lon)
    now = datetime.now(timezone.utc)
    previous = cache.get(key)
    age = (now - previous[0]).total_seconds() if previous else None
    if previous and age < 1800:
        return {**previous[1], "status": "cached"}
    try:
        response = httpx.get(
            "https://api.open-meteo.com/v1/forecast",
            timeout=6,
            params={
                "latitude": lat,
                "longitude": lon,
                "timezone": "Asia/Kolkata",
                "hourly": "temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m",
                "forecast_days": 7,
                "daily": "temperature_2m_max,precipitation_sum,et0_fao_evapotranspiration",
            },
        )
        response.raise_for_status()
        payload = response.json()
        hourly = payload["hourly"]
        hours = []
        for stamp, temp, humidity, probability, wind in zip(
            hourly["time"],
            hourly["temperature_2m"],
            hourly["relative_humidity_2m"],
            hourly["precipitation_probability"],
            hourly["wind_speed_10m"],
            strict=True,
        ):
            datetime.fromisoformat(stamp)
            if not all(
                math.isfinite(v) for v in (temp, humidity, probability, wind)
            ) or not (0 <= humidity <= 100 and 0 <= probability <= 100 and wind >= 0):
                raise ValueError("invalid hourly forecast")
            hours.append(
                dict(
                    time=stamp,
                    temp=temp,
                    humidity=humidity,
                    rain_probability=probability,
                    wind=wind,
                )
            )
        if not hours:
            raise ValueError("missing hourly forecast")
        daily = payload["daily"]
        days = []
        for d, temp, rain, et0 in zip(
            daily["time"],
            daily["temperature_2m_max"],
            daily["precipitation_sum"],
            daily["et0_fao_evapotranspiration"],
            strict=True,
        ):
            if (
                not all(math.isfinite(x) for x in (temp, rain, et0))
                or min(rain, et0) < 0
            ):
                raise ValueError("invalid measurement")
            days.append(
                dict(
                    date=date.fromisoformat(d).isoformat(),
                    temp=temp,
                    rain=rain,
                    et0=et0,
                )
            )
        if len(days) != 7:
            raise ValueError("incomplete forecast")
        result = dict(
            hours=hours,
            days=days,
            fetched=now.isoformat(),
            source=WEATHER,
            status="live",
        )
        cache[key] = (now, result)
        return result
    except (httpx.HTTPError, ValueError, TypeError, KeyError):
        if previous and age < 86400:
            return {**previous[1], "status": "stale"}
        raise HTTPException(503, "Weather provider unavailable")


def clean_photo(data):
    if len(data) > 5 * 1024**2:
        raise HTTPException(413, "Image exceeds 5 MB")
    try:
        with Image.open(BytesIO(data)) as im:
            if (
                im.format not in {"PNG", "JPEG", "WEBP", "MPO"}
                or min(im.size) < 64
                or im.width * im.height > 20_000_000
            ):
                raise ValueError()
            photo = ImageOps.exif_transpose(im).convert("RGB")
            photo.thumbnail((1400, 1400))
            output = BytesIO()
            photo.save(output, "JPEG", quality=85)
            return output.getvalue()
    except (ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError):
        raise HTTPException(
            422, "Use a clear JPEG, PNG or WebP image, at least 64 pixels per side"
        )


@lru_cache(maxsize=1)
def load_model(path):
    import torch

    manifest = json.loads(Path(path + ".json").read_text())
    return torch.jit.load(path, map_location="cpu").eval(), manifest


def screen(photo, crop):
    from .onnx_vision import predict, resolve_vision_model_path

    path = resolve_vision_model_path()
    if not path:
        return {"status": "model_unavailable"}
    if path.endswith(".onnx"):
        return predict(path, photo, crop)
    try:
        import torch
        from torchvision.transforms import Compose, Resize, ToTensor, Normalize

        model, meta = load_model(path)
        if crop.lower() not in meta["crops"]:
            return {"status": "unsupported_crop"}
        transform = Compose(
            [
                Resize((224, 224)),
                ToTensor(),
                Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
            ]
        )
        with torch.inference_mode():
            probs = (
                model(transform(Image.open(BytesIO(photo))).unsqueeze(0))[0]
                / meta["temperature"]
            ).softmax(0)
        score, idx = probs.max(0)
        label = meta["labels"][idx.item()]
        if not label.startswith(crop.lower() + "/") or score.item() < meta["threshold"]:
            return {"status": "uncertain", "version": meta["version"]}
        return {
            "status": "preliminary",
            "label": label,
            "confidence": score.item(),
            "version": meta["version"],
        }
    except (
        ImportError,
        RuntimeError,
        OSError,
        ValueError,
        KeyError,
        TypeError,
        IndexError,
    ):
        return {"status": "model_unavailable"}
