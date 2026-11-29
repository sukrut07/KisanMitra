"use client";
import { useEffect, useRef } from "react";
import type LType from "leaflet";
import "leaflet/dist/leaflet.css";
import { Farm } from "../../app/types";

export interface ClusterCircle {
  cluster_id: number;
  centroid_lat: number;
  centroid_lon: number;
  radius_km: number;
  observation_count: number;
  status: string;
  crops: string[];
}

export default function LeafletMap({
  farms,
  clusters = [],
  onSelectFarm,
}: {
  farms: Farm[];
  clusters?: ClusterCircle[];
  onSelectFarm?: (id: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LType.Map | null>(null);

  useEffect(() => {
    let active = true;
    if (!containerRef.current) return;

    import("leaflet").then((L) => {
      if (!active || !containerRef.current) return;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const center: [number, number] = farms.length
        ? [farms[0].lat, farms[0].lon]
        : [18.52, 73.86];

      const map = L.map(containerRef.current, {
        zoomControl: true,
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      }).setView(center, 8, { animate: false });
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      const bounds = L.latLngBounds([]);
      farms.forEach((farm) => {
        bounds.extend([farm.lat, farm.lon]);
        const marker = L.circleMarker([farm.lat, farm.lon], {
          radius: 7,
          color: "#14291a",
          fillColor: "#285d11",
          fillOpacity: 0.9,
          weight: 2,
        }).addTo(map);
        marker.bindPopup(`<strong>${farm.name}</strong><br/>${farm.district} · ${farm.area} ac`);
        if (onSelectFarm) {
          marker.on("click", () => onSelectFarm(farm.id));
        }
      });

      clusters.forEach((cl) => {
        bounds.extend([cl.centroid_lat, cl.centroid_lon]);
        const verified = cl.status === "expert_verified_cluster";
        L.circle([cl.centroid_lat, cl.centroid_lon], {
          radius: Math.max(2500, cl.radius_km * 1000),
          color: verified ? "#b91c1c" : "#d97706",
          fillColor: verified ? "#ef4444" : "#f59e0b",
          fillOpacity: 0.18,
          weight: 2,
        })
          .addTo(map)
          .bindPopup(
            `Cluster #${cl.cluster_id} (${cl.status})<br/>${cl.observation_count} observations · ${cl.crops.join(", ")}`,
          );
      });

      if (bounds.isValid() && (farms.length > 1 || clusters.length > 0)) {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 9, animate: false });
      }
    });

    return () => {
      active = false;
      try {
        mapRef.current?.stop();
        mapRef.current?.remove();
      } catch {
        // Ignore teardown race during fast route unmounts.
      }
      mapRef.current = null;
    };
  }, [farms, clusters, onSelectFarm]);

  return (
    <div className="km-leaflet-wrap">
      <div ref={containerRef} style={{ width: "100%", height: "320px", borderRadius: "10px" }} />
    </div>
  );
}
