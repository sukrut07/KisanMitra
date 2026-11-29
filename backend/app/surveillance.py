"""Geospatial disease surveillance using exact Haversine distance DBSCAN clustering."""

import math
from typing import Any


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance between two WGS84 points in kilometres."""
    r = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(min(1.0, math.sqrt(a)))


def cluster_observations(
    records: list[dict[str, Any]],
    eps_km: float = 25.0,
    min_samples: int = 2,
) -> dict[str, Any]:
    """Run deterministic DBSCAN over geo-tagged crop observations using Haversine km distance.

    Explicitly separates preliminary vision flags from expert-reviewed confirmations and never
    labels unverified symptom clusters as confirmed outbreaks.
    """
    n = len(records)
    if n == 0:
        return {
            "eps_km": eps_km,
            "min_samples": min_samples,
            "total_observations": 0,
            "clusters": [],
            "unclustered_points": 0,
            "methodology": "Haversine-distance DBSCAN over consented organization observations.",
        }

    labels = [-2] * n  # -2 unvisited, -1 noise, >=0 cluster id

    def region_query(idx: int) -> list[int]:
        p = records[idx]
        return [
            j
            for j, q in enumerate(records)
            if haversine_km(p["lat"], p["lon"], q["lat"], q["lon"]) <= eps_km
        ]

    cluster_id = 0
    for i in range(n):
        if labels[i] != -2:
            continue
        neighbors = region_query(i)
        if len(neighbors) < min_samples:
            labels[i] = -1
            continue
        labels[i] = cluster_id
        queue = list(neighbors)
        q_idx = 0
        while q_idx < len(queue):
            curr = queue[q_idx]
            q_idx += 1
            if labels[curr] == -1:
                labels[curr] = cluster_id
            elif labels[curr] != -2:
                continue
            else:
                labels[curr] = cluster_id
                curr_neighbors = region_query(curr)
                if len(curr_neighbors) >= min_samples:
                    for nb in curr_neighbors:
                        if nb not in queue:
                            queue.append(nb)
        cluster_id += 1

    clusters_map: dict[int, list[dict[str, Any]]] = {}
    noise_count = 0
    for idx, cid in enumerate(labels):
        if cid < 0:
            noise_count += 1
        else:
            clusters_map.setdefault(cid, []).append(records[idx])

    clusters = []
    for cid, items in sorted(clusters_map.items()):
        c_lat = sum(x["lat"] for x in items) / len(items)
        c_lon = sum(x["lon"] for x in items) / len(items)
        radius = max((haversine_km(c_lat, c_lon, x["lat"], x["lon"]) for x in items), default=0.0)
        crops = sorted({x["crop"] for x in items if x.get("crop")})
        districts = sorted({x["district"] for x in items if x.get("district")})
        expert_confirmed = sum(1 for x in items if x.get("reply"))
        preliminary_flagged = sum(
            1
            for x in items
            if (x.get("screening") or {}).get("status") == "preliminary"
            and not str((x.get("screening") or {}).get("label", "")).endswith("healthy")
        )
        status = "expert_verified_cluster" if expert_confirmed > 0 else "monitoring_symptom_cluster"
        clusters.append(
            {
                "cluster_id": cid,
                "centroid_lat": round(c_lat, 4),
                "centroid_lon": round(c_lon, 4),
                "radius_km": round(radius, 2),
                "observation_count": len(items),
                "farm_count": len({x["farm_id"] for x in items}),
                "crops": crops,
                "districts": districts,
                "preliminary_screening_count": preliminary_flagged,
                "expert_confirmed_count": expert_confirmed,
                "status": status,
                "notice": (
                    "Includes expert-reviewed observations."
                    if expert_confirmed > 0
                    else "Unverified symptom reports only — requires expert field verification before outbreak classification."
                ),
            }
        )

    return {
        "eps_km": eps_km,
        "min_samples": min_samples,
        "total_observations": n,
        "clusters": clusters,
        "unclustered_points": noise_count,
        "methodology": "Haversine-distance DBSCAN over consented organization observations.",
    }
