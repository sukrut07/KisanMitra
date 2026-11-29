"""Deterministic agronomy rules, crop stage calendar, Climate-to-Action reassessment, and rotation planner."""

from datetime import date, timedelta
import time
from typing import Any

from sqlalchemy import select, update
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from .db import actions, calendar_revisions, farm_alerts, field_notes

FAO_SOURCE = "https://www.fao.org/4/X0490E/x0490e00.htm"

CROP_CATALOG: dict[str, dict[str, Any]] = {
    "tomato": {
        "scientific": "Solanum lycopersicum",
        "family": "Solanaceae",
        "vision_supported": True,
        "duration_days": 115,
        "seasons": ["kharif", "rabi", "summer"],
        "soil_preference": ["loam", "sandy loam", "clay loam", "black"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.6, "development": 0.85, "mid": 1.15, "late": 0.8},
        "stage_days": [("sowing", 0), ("germination", 10), ("vegetative", 30), ("flowering", 55), ("fruiting", 85), ("harvest_prep", 105)],
    },
    "potato": {
        "scientific": "Solanum tuberosum",
        "family": "Solanaceae",
        "vision_supported": True,
        "duration_days": 105,
        "seasons": ["rabi"],
        "soil_preference": ["sandy loam", "loam", "silt loam"],
        "ph_range": [5.5, 6.5],
        "kc": {"initial": 0.5, "development": 0.85, "mid": 1.15, "late": 0.75},
        "stage_days": [("sowing", 0), ("germination", 14), ("vegetative", 35), ("flowering", 55), ("fruiting", 80), ("harvest_prep", 95)],
    },
    "pepper": {
        "scientific": "Capsicum annuum",
        "family": "Solanaceae",
        "vision_supported": True,
        "duration_days": 120,
        "seasons": ["kharif", "rabi", "summer"],
        "soil_preference": ["loam", "sandy loam", "black"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.6, "development": 0.85, "mid": 1.05, "late": 0.9},
        "stage_days": [("sowing", 0), ("germination", 12), ("vegetative", 35), ("flowering", 60), ("fruiting", 90), ("harvest_prep", 110)],
    },
    "onion": {
        "scientific": "Allium cepa",
        "family": "Amaryllidaceae",
        "vision_supported": False,
        "duration_days": 120,
        "seasons": ["kharif", "late_kharif", "rabi"],
        "soil_preference": ["loam", "sandy loam", "black", "alluvial"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.7, "development": 0.88, "mid": 1.05, "late": 0.75},
        "stage_days": [("sowing", 0), ("germination", 12), ("vegetative", 40), ("flowering", 70), ("fruiting", 95), ("harvest_prep", 110)],
    },
    "soybean": {
        "scientific": "Glycine max",
        "family": "Fabaceae",
        "vision_supported": False,
        "duration_days": 105,
        "seasons": ["kharif"],
        "soil_preference": ["black", "clay loam", "loam"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.4, "development": 0.78, "mid": 1.15, "late": 0.5},
        "stage_days": [("sowing", 0), ("germination", 8), ("vegetative", 28), ("flowering", 48), ("fruiting", 75), ("harvest_prep", 95)],
    },
    "wheat": {
        "scientific": "Triticum aestivum",
        "family": "Poaceae",
        "vision_supported": False,
        "duration_days": 120,
        "seasons": ["rabi"],
        "soil_preference": ["clay loam", "loam", "black"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.3, "development": 0.75, "mid": 1.15, "late": 0.4},
        "stage_days": [("sowing", 0), ("germination", 10), ("vegetative", 35), ("flowering", 65), ("fruiting", 90), ("harvest_prep", 110)],
    },
    "rice": {
        "scientific": "Oryza sativa",
        "family": "Poaceae",
        "vision_supported": False,
        "duration_days": 130,
        "seasons": ["kharif"],
        "soil_preference": ["clay", "clay loam", "alluvial"],
        "ph_range": [5.5, 7.0],
        "kc": {"initial": 1.05, "development": 1.12, "mid": 1.2, "late": 0.9},
        "stage_days": [("sowing", 0), ("germination", 12), ("vegetative", 40), ("flowering", 75), ("fruiting", 105), ("harvest_prep", 120)],
    },
    "maize": {
        "scientific": "Zea mays",
        "family": "Poaceae",
        "vision_supported": False,
        "duration_days": 110,
        "seasons": ["kharif", "rabi"],
        "soil_preference": ["loam", "sandy loam", "clay loam"],
        "ph_range": [5.8, 7.2],
        "kc": {"initial": 0.3, "development": 0.75, "mid": 1.2, "late": 0.6},
        "stage_days": [("sowing", 0), ("germination", 9), ("vegetative", 30), ("flowering", 55), ("fruiting", 82), ("harvest_prep", 100)],
    },
    "sugarcane": {
        "scientific": "Saccharum officinarum",
        "family": "Poaceae",
        "vision_supported": False,
        "duration_days": 365,
        "seasons": ["kharif"],
        "soil_preference": ["black", "loam", "alluvial"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.4, "development": 0.8, "mid": 1.25, "late": 0.75},
        "stage_days": [("sowing", 0), ("germination", 30), ("tillering", 90), ("grand_growth", 180), ("ripening", 300), ("harvest_prep", 350)],
        "market_price_inr_per_q": 315,
        "water_requirement_mm": 1500,
        "fertilizer_npk": "250-115-115",
        "common_diseases": ["red rot", "smut", "wilt", "ratoon stunting"],
        "region": ["Maharashtra", "Uttar Pradesh", "Karnataka"],
    },
    "cotton": {
        "scientific": "Gossypium hirsutum",
        "family": "Malvaceae",
        "vision_supported": False,
        "duration_days": 180,
        "seasons": ["kharif"],
        "soil_preference": ["black", "clay loam"],
        "ph_range": [6.0, 8.0],
        "kc": {"initial": 0.35, "development": 0.75, "mid": 1.15, "late": 0.7},
        "stage_days": [("sowing", 0), ("germination", 10), ("vegetative", 45), ("squaring", 70), ("boll_formation", 100), ("harvest_prep", 165)],
        "market_price_inr_per_q": 6620,
        "water_requirement_mm": 700,
        "fertilizer_npk": "120-60-60",
        "common_diseases": ["bollworm", "aphids", "leaf curl", "fusarium wilt"],
        "region": ["Maharashtra", "Gujarat", "Andhra Pradesh"],
    },
    "banana": {
        "scientific": "Musa acuminata",
        "family": "Musaceae",
        "vision_supported": False,
        "duration_days": 365,
        "seasons": ["kharif", "rabi", "summer"],
        "soil_preference": ["loam", "sandy loam", "alluvial"],
        "ph_range": [5.5, 7.5],
        "kc": {"initial": 0.5, "development": 0.85, "mid": 1.1, "late": 1.0},
        "stage_days": [("planting", 0), ("establishment", 60), ("vegetative", 150), ("flower_initiation", 240), ("bunch_development", 300), ("harvest_prep", 350)],
        "market_price_inr_per_q": 1500,
        "water_requirement_mm": 1200,
        "fertilizer_npk": "200-60-200",
        "common_diseases": ["Panama wilt", "sigatoka", "bunchy top"],
        "region": ["Maharashtra", "Tamil Nadu", "Andhra Pradesh"],
    },
    "mango": {
        "scientific": "Mangifera indica",
        "family": "Anacardiaceae",
        "vision_supported": False,
        "duration_days": 180,
        "seasons": ["summer"],
        "soil_preference": ["loam", "sandy loam", "alluvial", "black"],
        "ph_range": [5.5, 7.5],
        "kc": {"initial": 0.5, "development": 0.7, "mid": 1.0, "late": 0.8},
        "stage_days": [("flowering", 0), ("fruit_set", 30), ("fruit_development", 70), ("pre_harvest", 130), ("harvest_prep", 165)],
        "market_price_inr_per_q": 4000,
        "water_requirement_mm": 900,
        "fertilizer_npk": "100-50-100",
        "common_diseases": ["anthracnose", "powdery mildew", "mango hopper", "stem end rot"],
        "region": ["Maharashtra", "Andhra Pradesh", "Uttar Pradesh"],
    },
    "chickpea": {
        "scientific": "Cicer arietinum",
        "family": "Fabaceae",
        "vision_supported": False,
        "duration_days": 95,
        "seasons": ["rabi"],
        "soil_preference": ["sandy loam", "loam", "black"],
        "ph_range": [6.0, 8.0],
        "kc": {"initial": 0.4, "development": 0.7, "mid": 1.0, "late": 0.5},
        "stage_days": [("sowing", 0), ("germination", 8), ("vegetative", 30), ("flowering", 55), ("pod_filling", 70), ("harvest_prep", 88)],
        "market_price_inr_per_q": 5200,
        "water_requirement_mm": 350,
        "fertilizer_npk": "20-50-30",
        "common_diseases": ["Ascochyta blight", "fusarium wilt", "pod borer"],
        "region": ["Maharashtra", "Madhya Pradesh", "Rajasthan"],
    },
    "turmeric": {
        "scientific": "Curcuma longa",
        "family": "Zingiberaceae",
        "vision_supported": False,
        "duration_days": 270,
        "seasons": ["kharif"],
        "soil_preference": ["sandy loam", "loam", "clay loam"],
        "ph_range": [5.5, 7.5],
        "kc": {"initial": 0.5, "development": 0.8, "mid": 1.1, "late": 0.9},
        "stage_days": [("planting", 0), ("sprouting", 20), ("vegetative", 80), ("rhizome_formation", 150), ("maturity", 240), ("harvest_prep", 260)],
        "market_price_inr_per_q": 10000,
        "water_requirement_mm": 1200,
        "fertilizer_npk": "60-50-120",
        "common_diseases": ["rhizome rot", "leaf blotch", "leaf spot"],
        "region": ["Maharashtra", "Andhra Pradesh", "Telangana"],
    },
    "groundnut": {
        "scientific": "Arachis hypogaea",
        "family": "Fabaceae",
        "vision_supported": False,
        "duration_days": 120,
        "seasons": ["kharif", "summer"],
        "soil_preference": ["sandy loam", "loam"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.4, "development": 0.7, "mid": 1.1, "late": 0.6},
        "stage_days": [("sowing", 0), ("germination", 8), ("vegetative", 25), ("pegging", 45), ("pod_development", 75), ("harvest_prep", 110)],
        "market_price_inr_per_q": 5600,
        "water_requirement_mm": 500,
        "fertilizer_npk": "25-50-0",
        "common_diseases": ["early leaf spot", "late leaf spot", "rust", "collar rot"],
        "region": ["Maharashtra", "Gujarat", "Andhra Pradesh"],
    },
    "brinjal": {
        "scientific": "Solanum melongena",
        "family": "Solanaceae",
        "vision_supported": False,
        "duration_days": 150,
        "seasons": ["kharif", "rabi", "summer"],
        "soil_preference": ["loam", "sandy loam", "clay loam"],
        "ph_range": [5.5, 7.0],
        "kc": {"initial": 0.5, "development": 0.8, "mid": 1.1, "late": 0.85},
        "stage_days": [("nursery", 0), ("transplant", 30), ("vegetative", 55), ("flowering", 80), ("fruiting", 105), ("harvest_prep", 140)],
        "market_price_inr_per_q": 1800,
        "water_requirement_mm": 600,
        "fertilizer_npk": "100-50-50",
        "common_diseases": ["little leaf", "fruit and shoot borer", "phomopsis blight"],
        "region": ["Maharashtra", "West Bengal", "Andhra Pradesh"],
    },
    "cauliflower": {
        "scientific": "Brassica oleracea var. botrytis",
        "family": "Brassicaceae",
        "vision_supported": False,
        "duration_days": 90,
        "seasons": ["rabi"],
        "soil_preference": ["loam", "clay loam", "sandy loam"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.4, "development": 0.75, "mid": 1.05, "late": 0.8},
        "stage_days": [("nursery", 0), ("transplant", 25), ("vegetative", 50), ("heading", 65), ("curd_formation", 75), ("harvest_prep", 85)],
        "market_price_inr_per_q": 2000,
        "water_requirement_mm": 400,
        "fertilizer_npk": "120-60-60",
        "common_diseases": ["black rot", "downy mildew", "caterpillar"],
        "region": ["Maharashtra", "Punjab", "Bihar"],
    },
    "okra": {
        "scientific": "Abelmoschus esculentus",
        "family": "Malvaceae",
        "vision_supported": False,
        "duration_days": 90,
        "seasons": ["kharif", "summer"],
        "soil_preference": ["loam", "sandy loam"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.4, "development": 0.75, "mid": 1.05, "late": 0.65},
        "stage_days": [("sowing", 0), ("germination", 7), ("vegetative", 30), ("flowering", 50), ("fruiting", 65), ("harvest_prep", 82)],
        "market_price_inr_per_q": 2500,
        "water_requirement_mm": 450,
        "fertilizer_npk": "80-40-40",
        "common_diseases": ["yellow vein mosaic", "powdery mildew", "fruit borer"],
        "region": ["Maharashtra", "West Bengal", "Gujarat"],
        "category": "vegetable",
        "approach": "Raised-bed ridge sowing with yellow sticky traps for whitefly (YVMV vector) control.",
        "irrigation_method": "Drip every 2-3 days; avoid waterlogging at germination.",
        "pest_management": "Neem oil 1500 ppm + pheromone traps for shoot & fruit borer.",
        "nutrient_plan": "Basal FYM 10 t/ha + split N at 25 and 45 DAS.",
    },
    "cabbage": {
        "scientific": "Brassica oleracea var. capitata",
        "family": "Brassicaceae",
        "vision_supported": False,
        "duration_days": 95,
        "seasons": ["rabi"],
        "soil_preference": ["loam", "clay loam", "sandy loam"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.45, "development": 0.75, "mid": 1.05, "late": 0.9},
        "stage_days": [("nursery", 0), ("transplant", 25), ("vegetative", 45), ("cupping", 60), ("head_fill", 75), ("harvest_prep", 88)],
        "market_price_inr_per_q": 1600,
        "water_requirement_mm": 380,
        "fertilizer_npk": "120-60-60",
        "common_diseases": ["black rot", "diamondback moth", "clubroot"],
        "region": ["Maharashtra", "Karnataka", "West Bengal"],
        "category": "vegetable",
        "approach": "Raised-bed transplanting at 45x45 cm with mustard trap crop border.",
        "irrigation_method": "Light frequent drip irrigation during head-filling to prevent splitting.",
        "pest_management": "Bt spray + sticky traps for diamondback moth.",
        "nutrient_plan": "Boron foliar check + split NPK 120:60:60.",
    },
    "chilli": {
        "scientific": "Capsicum frutescens",
        "family": "Solanaceae",
        "vision_supported": True,
        "duration_days": 150,
        "seasons": ["kharif", "rabi", "summer"],
        "soil_preference": ["black", "loam", "sandy loam"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.6, "development": 0.85, "mid": 1.05, "late": 0.9},
        "stage_days": [("nursery", 0), ("transplant", 35), ("vegetative", 60), ("flowering", 85), ("fruiting", 110), ("harvest_prep", 140)],
        "market_price_inr_per_q": 8500,
        "water_requirement_mm": 550,
        "fertilizer_npk": "100-50-50",
        "common_diseases": ["thrips", "leaf curl virus", "anthracnose", "mites"],
        "region": ["Maharashtra", "Andhra Pradesh", "Karnataka"],
        "category": "vegetable",
        "approach": "Silver-black mulching with raised beds to suppress thrips and conserve moisture.",
        "irrigation_method": "Drip fertigation with moisture tension held near field capacity.",
        "pest_management": "Blue sticky traps for thrips + marigold trap crop.",
        "nutrient_plan": "Calcium nitrate + potash boost during flowering and fruit set.",
    },
    "spinach": {
        "scientific": "Spinacia oleracea",
        "family": "Amaranthaceae",
        "vision_supported": False,
        "duration_days": 45,
        "seasons": ["rabi", "kharif", "summer"],
        "soil_preference": ["loam", "sandy loam", "alluvial"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.5, "development": 0.8, "mid": 1.0, "late": 0.95},
        "stage_days": [("sowing", 0), ("germination", 6), ("rosette", 18), ("leaf_expansion", 30), ("first_cut", 38), ("harvest_prep", 42)],
        "market_price_inr_per_q": 2200,
        "water_requirement_mm": 220,
        "fertilizer_npk": "60-30-30",
        "common_diseases": ["downy mildew", "leaf spot", "aphids"],
        "region": ["Maharashtra", "Punjab", "Gujarat"],
        "category": "vegetable",
        "approach": "Short-duration multi-cut leafy beds with morning harvest for crispness.",
        "irrigation_method": "Micro-sprinkler or gentle furrow every 4-5 days.",
        "pest_management": "Avoid overhead evening watering to prevent downy mildew.",
        "nutrient_plan": "Nitrogen top-dressing after each leaf cutting.",
    },
    "cucumber": {
        "scientific": "Cucumis sativus",
        "family": "Cucurbitaceae",
        "vision_supported": False,
        "duration_days": 70,
        "seasons": ["kharif", "summer"],
        "soil_preference": ["sandy loam", "loam"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.45, "development": 0.7, "mid": 1.0, "late": 0.75},
        "stage_days": [("sowing", 0), ("germination", 6), ("vining", 20), ("flowering", 35), ("fruiting", 48), ("harvest_prep", 65)],
        "market_price_inr_per_q": 1900,
        "water_requirement_mm": 350,
        "fertilizer_npk": "80-40-40",
        "common_diseases": ["downy mildew", "powdery mildew", "fruit fly"],
        "region": ["Maharashtra", "Karnataka", "Uttar Pradesh"],
        "category": "vegetable",
        "approach": "Trellis/bamboo staking improves airflow, fruit straightness, and spray coverage.",
        "irrigation_method": "Daily short drip pulse during fruiting; avoid wetting leaves.",
        "pest_management": "Cue-lure fruit fly traps (12/ha) from flower initiation.",
        "nutrient_plan": "Balanced NPK + micronutrients (Zn, B) at flowering.",
    },
    "bitter_gourd": {
        "scientific": "Momordica charantia",
        "family": "Cucurbitaceae",
        "vision_supported": False,
        "duration_days": 100,
        "seasons": ["kharif", "summer"],
        "soil_preference": ["sandy loam", "loam", "alluvial"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.5, "development": 0.75, "mid": 1.05, "late": 0.8},
        "stage_days": [("sowing", 0), ("germination", 8), ("vining", 28), ("flowering", 45), ("fruiting", 62), ("harvest_prep", 90)],
        "market_price_inr_per_q": 3400,
        "water_requirement_mm": 420,
        "fertilizer_npk": "75-50-50",
        "common_diseases": ["fruit fly", "downy mildew", "mosaic virus"],
        "region": ["Maharashtra", "Tamil Nadu", "Bihar"],
        "category": "vegetable",
        "approach": "Overhead bower/pandal trellis with cue-lure pheromone traps for fruit fly.",
        "irrigation_method": "Drip irrigation every 2-3 days; mulch basins in summer.",
        "pest_management": "Cue-lure traps + prompt removal of infested fruits.",
        "nutrient_plan": "Well-rotted compost + split K at fruiting flushes.",
    },
    "bottle_gourd": {
        "scientific": "Lagenaria siceraria",
        "family": "Cucurbitaceae",
        "vision_supported": False,
        "duration_days": 95,
        "seasons": ["kharif", "summer"],
        "soil_preference": ["sandy loam", "loam", "alluvial"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.5, "development": 0.75, "mid": 1.0, "late": 0.8},
        "stage_days": [("sowing", 0), ("germination", 7), ("vining", 25), ("flowering", 42), ("fruiting", 60), ("harvest_prep", 85)],
        "market_price_inr_per_q": 1700,
        "water_requirement_mm": 400,
        "fertilizer_npk": "80-40-40",
        "common_diseases": ["powdery mildew", "red pumpkin beetle", "fruit fly"],
        "region": ["Maharashtra", "Uttar Pradesh", "Gujarat"],
        "category": "vegetable",
        "approach": "3G cutting/training on trellis increases female flowers and marketable yield.",
        "irrigation_method": "Drip or basin irrigation every 3-4 days.",
        "pest_management": "Cue-lure traps + morning scouting for pumpkin beetle.",
        "nutrient_plan": "Organic basal manure + potash top-dress at fruit set.",
    },
    "garlic": {
        "scientific": "Allium sativum",
        "family": "Amaryllidaceae",
        "vision_supported": False,
        "duration_days": 135,
        "seasons": ["rabi"],
        "soil_preference": ["loam", "clay loam", "black"],
        "ph_range": [6.0, 7.5],
        "kc": {"initial": 0.65, "development": 0.85, "mid": 1.0, "late": 0.7},
        "stage_days": [("planting", 0), ("sprouting", 12), ("vegetative", 45), ("bulbing", 85), ("maturation", 115), ("harvest_prep", 128)],
        "market_price_inr_per_q": 9000,
        "water_requirement_mm": 450,
        "fertilizer_npk": "100-50-50",
        "common_diseases": ["purple blotch", "stemphylium blight", "thrips"],
        "region": ["Maharashtra", "Madhya Pradesh", "Rajasthan"],
        "category": "vegetable",
        "approach": "Flat/raised bed clove planting with sulfur supplementation for bulb pungency.",
        "irrigation_method": "Stop irrigation 12-15 days before harvest for better curing & shelf life.",
        "pest_management": "Blue sticky traps for thrips; avoid excessive N.",
        "nutrient_plan": "NPK 100:50:50 + 30 kg/ha elemental sulfur.",
    },
    "carrot": {
        "scientific": "Daucus carota",
        "family": "Apiaceae",
        "vision_supported": False,
        "duration_days": 85,
        "seasons": ["rabi"],
        "soil_preference": ["sandy loam", "loam"],
        "ph_range": [6.0, 7.0],
        "kc": {"initial": 0.5, "development": 0.8, "mid": 1.05, "late": 0.85},
        "stage_days": [("sowing", 0), ("germination", 10), ("thinning", 22), ("root_swell", 45), ("maturation", 70), ("harvest_prep", 80)],
        "market_price_inr_per_q": 2100,
        "water_requirement_mm": 340,
        "fertilizer_npk": "60-60-80",
        "common_diseases": ["alternaria leaf blight", "root-knot nematode", "cavity spot"],
        "region": ["Maharashtra", "Punjab", "Haryana"],
        "category": "vegetable",
        "approach": "Deep loose sandy-loam raised beds with early thinning at 18-22 DAS.",
        "irrigation_method": "Uniform moisture prevents root cracking and forking.",
        "pest_management": "Crop rotation with marigold/cereals to suppress nematodes.",
        "nutrient_plan": "Avoid fresh undecomposed manure; prioritize potash for root color.",
    },
}


def compute_crop_stage(crop: str, sown: date, today_date: date) -> dict[str, Any]:
    """Compute crop growth stage, days after sowing, progress, and FAO-56 Kc."""
    profile = CROP_CATALOG.get(crop.lower(), CROP_CATALOG["tomato"])
    das = max(0, (today_date - sown).days)
    duration = profile["duration_days"]
    progress = min(100, round(das / max(1, duration) * 100))

    stage = "sowing"
    for stage_name, threshold_days in profile["stage_days"]:
        if das >= threshold_days:
            stage = stage_name

    if stage in ("sowing", "germination"):
        kc = profile["kc"]["initial"]
    elif stage == "vegetative":
        kc = profile["kc"]["development"]
    elif stage in ("flowering", "fruiting"):
        kc = profile["kc"]["mid"]
    else:
        kc = profile["kc"]["late"]

    return {
        "crop": crop.lower(),
        "scientific": profile["scientific"],
        "family": profile["family"],
        "vision_supported": profile["vision_supported"],
        "days_after_sowing": das,
        "duration_days": duration,
        "progress_pct": progress,
        "stage": stage,
        "kc": kc,
        "kc_source": FAO_SOURCE,
    }


def generate_stage_calendar(s, fid: int, crop: str, sown: date, today_date: date) -> None:
    """Ensure baseline crop-stage activities exist for a planting cycle."""
    existing_kinds = {
        row["kind"]
        for row in s.execute(select(actions.c.kind).where(actions.c.farm_id == fid, actions.c.done.is_(False))).mappings()
    }
    stage_info = compute_crop_stage(crop, sown, today_date)
    templates = [
        ("record_conditions", max(sown, today_date), "Farm registration", "germination", "Inspect germination/stand and top-soil moisture."),
        ("irrigation_review", max(sown + timedelta(days=14), today_date + timedelta(days=2)), "FAO-56 crop stage schedule", stage_info["stage"], "Check root-zone moisture against recent effective rainfall."),
        ("crop_inspection", max(sown + timedelta(days=28), today_date + timedelta(days=5)), "Stage scouting protocol", "vegetative", "Inspect lower leaves for spots, pests, or nutrient stress."),
        ("harvest_prep", max(sown + timedelta(days=95), today_date + timedelta(days=14)), "Crop maturity calendar", "harvest_prep", "Plan pre-harvest moisture reduction and market readiness."),
    ]
    for kind, due, source, stage, details in templates:
        if kind not in existing_kinds:
            s.execute(
                actions.insert().values(
                    farm_id=fid,
                    kind=kind,
                    due=due,
                    original_due=due,
                    done=False,
                    status="pending",
                    status_reason="",
                    source=source,
                    stage=stage,
                    details=details,
                )
            )


def upsert_alert(
    s,
    fid: int,
    kind: str,
    severity: str,
    dedup_key: str,
    title: str,
    message: str,
    payload: dict[str, Any],
) -> None:
    """Insert an idempotent alert if dedup_key is not already stored for this farm."""
    existing = s.execute(
        select(farm_alerts.c.id).where(
            farm_alerts.c.farm_id == fid,
            farm_alerts.c.dedup_key == dedup_key,
        )
    ).first()
    if existing:
        return
    s.execute(
        farm_alerts.insert().values(
            farm_id=fid,
            kind=kind,
            severity=severity,
            dedup_key=dedup_key,
            title=title,
            message=message,
            payload=payload,
            read=False,
            created=int(time.time()),
        )
    )


def reassess_calendar_for_weather(
    s,
    fid: int,
    forecast_data: dict[str, Any],
    today_date: date,
) -> list[dict[str, Any]]:
    """Climate-to-Action Engine: reassess pending irrigation/field tasks and raise alerts."""
    if forecast_data.get("status") == "stale":
        return []

    days = forecast_data.get("days", [])
    upcoming = [d for d in days if today_date.isoformat() <= d["date"] <= (today_date + timedelta(days=2)).isoformat()]
    if not upcoming:
        return []

    max_rain = max(d["rain"] for d in upcoming)
    max_temp = max(d["temp"] for d in upcoming)
    reassessments: list[dict[str, Any]] = []

    if max_rain >= 10.0:
        rain_day = next(d for d in upcoming if d["rain"] == max_rain)
        upsert_alert(
            s,
            fid,
            kind="forecast_change",
            severity="warning",
            dedup_key=f"rain:{rain_day['date']}",
            title="Rain forecast window",
            message=f"Expected rainfall of {max_rain} mm on {rain_day['date']} (Open-Meteo). Irrigation activities are flagged for reassessment.",
            payload={"date": rain_day["date"], "rain_mm": max_rain, "source": forecast_data.get("source"), "fetched": forecast_data.get("fetched")},
        )
        pending_irrigation = s.execute(
            select(actions).where(
                actions.c.farm_id == fid,
                actions.c.done.is_(False),
                actions.c.kind == "irrigation_review",
            )
        ).mappings().all()

        recent_irrigation = s.execute(
            select(field_notes.c.occurred)
            .where(
                field_notes.c.farm_id == fid,
                field_notes.c.kind == "irrigation",
                field_notes.c.occurred >= today_date - timedelta(days=2),
            )
            .order_by(field_notes.c.occurred.desc())
            .limit(1)
        ).first()

        for act in pending_irrigation:
            due = act["due"]
            rain_date = date.fromisoformat(rain_day["date"])
            if abs((due - rain_date).days) <= 2:
                new_due = rain_date + timedelta(days=2)
                if new_due != due:
                    already = s.execute(
                        select(calendar_revisions.c.id).where(
                            calendar_revisions.c.action_id == act["id"],
                            calendar_revisions.c.updated_due == new_due,
                        )
                    ).first()
                    if not already:
                        irrig_note = (
                            f" Combined with recent irrigation on {recent_irrigation[0].isoformat()}."
                            if recent_irrigation
                            else ""
                        )
                        reason = (
                            f"Forecast rainfall ({max_rain} mm on {rain_day['date']}) reduces immediate "
                            f"irrigation urgency; shifted review post-rain.{irrig_note}"
                        )
                        evidence = {
                            "source": forecast_data.get("source"),
                            "fetched": forecast_data.get("fetched"),
                            "rain_mm": max_rain,
                            "rain_date": rain_day["date"],
                        }
                        s.execute(
                            update(actions).where(actions.c.id == act["id"]).values(due=new_due)
                        )
                        s.execute(
                            calendar_revisions.insert().values(
                                farm_id=fid,
                                action_id=act["id"],
                                original_due=due,
                                updated_due=new_due,
                                reason=reason,
                                evidence=evidence,
                                confirmed=False,
                                created=int(time.time()),
                            )
                        )
                        reassessments.append(
                            {
                                "action_id": act["id"],
                                "original_due": due.isoformat(),
                                "updated_due": new_due.isoformat(),
                                "reason": reason,
                            }
                        )

    if max_temp >= 38.0:
        hot_day = next(d for d in upcoming if d["temp"] == max_temp)
        upsert_alert(
            s,
            fid,
            kind="weather_warning",
            severity="warning",
            dedup_key=f"heat:{hot_day['date']}",
            title="High temperature watch",
            message=f"Daytime maximum of {max_temp} °C forecast on {hot_day['date']}. Inspect crop moisture and schedule irrigation during cooler hours.",
            payload={"date": hot_day["date"], "temp_c": max_temp, "source": forecast_data.get("source"), "fetched": forecast_data.get("fetched")},
        )

    return reassessments


def plan_crop_rotation(
    current_crop: str,
    soil_type: str,
    season: str,
    irrigation_available: bool,
) -> dict[str, Any]:
    """Deterministic crop rotation explorer based on botanical family breaks and soil/water fit."""
    current = current_crop.lower()
    current_family = CROP_CATALOG.get(current, {}).get("family", "Solanaceae")
    soil_norm = soil_type.strip().lower()
    season_norm = season.strip().lower()

    options = []
    for crop_name, info in CROP_CATALOG.items():
        if crop_name == current:
            continue
        score = 50
        reasons = []
        if info["family"] != current_family:
            score += 25
            reasons.append(f"Breaks {current_family} pest/disease cycle by rotating to {info['family']}.")
        else:
            score -= 15
            reasons.append(f"Shares {current_family} family with {current}; weaker disease break.")
        if info["family"] == "Fabaceae":
            score += 15
            reasons.append("Legume crop contributes biological nitrogen fixation residue.")
        if season_norm in info["seasons"]:
            score += 15
            reasons.append(f"Compatible with {season_norm} cropping window.")
        else:
            score -= 20
            reasons.append(f"Typically outside primary {season_norm} planting window.")
        if any(s in soil_norm for s in info["soil_preference"]):
            score += 10
            reasons.append(f"Well-suited to {soil_type} texture.")
        if crop_name == "rice" and not irrigation_available:
            score -= 30
            reasons.append("High water demand requires assured irrigation or high rainfall.")

        options.append(
            {
                "crop": crop_name,
                "scientific": info["scientific"],
                "family": info["family"],
                "duration_days": info["duration_days"],
                "fit_score": max(0, min(100, score)),
                "reasons": reasons,
                "vision_supported": info["vision_supported"],
            }
        )

    options.sort(key=lambda item: item["fit_score"], reverse=True)
    return {
        "current_crop": current,
        "current_family": current_family,
        "season": season_norm,
        "soil_type": soil_type,
        "irrigation_available": irrigation_available,
        "recommendations": options,
        "limitations": "Rule-based botanical family and seasonal compatibility guide. Validate local variety maturity and market access with your KVK/FPO agronomist.",
        "sources": [FAO_SOURCE, "https://icar.org.in/"],
    }


def estimate_crop_suitability(
    crop: str,
    soil_type: str,
    ph: float | None,
    seasonal_rain_mm: float,
    mean_temp_c: float,
) -> dict[str, Any]:
    """Educational crop suitability baseline combining soil, pH, and climatic envelope."""
    c = crop.lower()
    info = CROP_CATALOG.get(c)
    if not info:
        return {"status": "unsupported_crop", "crop": crop}

    factors = []
    score = 70
    if ph is not None:
        lo, hi = info["ph_range"]
        if lo <= ph <= hi:
            score += 15
            factors.append(f"Confirmed pH {ph} falls within target range {lo}–{hi}.")
        else:
            score -= 15
            factors.append(f"Confirmed pH {ph} is outside target range {lo}–{hi}; consider soil amendment review.")
    else:
        factors.append("No confirmed pH measurement on record; suitability reflects climate and soil class only.")

    soil_norm = soil_type.strip().lower()
    if any(s in soil_norm for s in info["soil_preference"]):
        score += 10
        factors.append(f"{soil_type} texture matches documented root zone preference.")
    else:
        factors.append(f"Verify drainage and organic matter for {soil_type} soil.")

    if mean_temp_c > 38:
        score -= 15
        factors.append(f"Mean temperature ({mean_temp_c} °C) introduces heat stress during flowering.")
    elif 18 <= mean_temp_c <= 32:
        score += 5
        factors.append(f"Temperature ({mean_temp_c} °C) aligns with vegetative and reproductive growth.")

    if c == "rice" and seasonal_rain_mm < 700:
        score -= 20
        factors.append("Seasonal rainfall below 700 mm requires supplemental irrigation for paddy.")

    return {
        "crop": c,
        "scientific": info["scientific"],
        "suitability_index": max(0, min(100, score)),
        "classification": "educational_baseline",
        "factors": factors,
        "limitations": "Educational heuristic baseline (not a yield guarantee or calibrated regional agronomic prescription). Consult local KVK trials.",
    }
