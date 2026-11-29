"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldBoundary, fieldRelief } from "./CropInstances";
import { useStoryState } from "../animation/ScrollProvider";

export function RootSystem() {
  const story = useStoryState();
  const ref = useRef<THREE.LineSegments>(null);

  const { geometry, material } = useMemo(() => {
    let seed = 313;
    const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    const tau = Math.PI * 2;
    const pts: number[] = [];
    for (let i = 0; i < 160; i++) {
      let a = rand() * tau;
      const end = 0.12 + rand() ** 2 * 0.56;
      let prev: number[] | undefined;
      for (let k = 0; k <= 10; k++) {
        const t = (k / 10) * end;
        a += (rand() - 0.5) * 0.04;
        const r = fieldBoundary(a) * (1 - 0.11 * t - 0.72 * t ** 3) + 0.025;
        const x = r * Math.cos(a);
        const z = r * Math.sin(a) * 0.85;
        const p = [x, fieldRelief(x, z) * (1 - t) - t * 1.75, z];
        if (prev) pts.push(...prev, ...p);
        if (k % 3 === 2) pts.push(...p, x + 0.07 * Math.sin(a), p[1] - 0.07, z - 0.07 * Math.cos(a));
        prev = p;
      }
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xd9c293,
      transparent: true,
      opacity: 0.65,
    });
    return { geometry: geom, material: mat };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(() => {
    if (!ref.current) return;
    ref.current.visible = story.current.roots;
    const manual = story.current.manualLayer;
    const explode = manual !== null ? Math.min(1, manual / 4) : story.current.soilExplode;
    const rainActive = story.current.manualRain !== null ? Number(story.current.manualRain) : story.current.climateRain;
    ref.current.position.y = THREE.MathUtils.lerp(ref.current.position.y, -explode * 0.05, 0.1);
    material.opacity = THREE.MathUtils.lerp(material.opacity, 0.56 + explode * 0.4, 0.1);
    const hydrated = story.current.moisture || rainActive > 0.35;
    material.color.lerp(new THREE.Color(hydrated ? 0x9ce3ce : 0xe4cf9d), 0.08);
  });

  return <lineSegments ref={ref} geometry={geometry} material={material} />;
}
