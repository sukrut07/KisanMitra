"use client";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CropInstances } from "./CropInstances";
import { SoilLayers } from "./SoilLayers";
import { RootSystem } from "./RootSystem";
import { ClimateEffects } from "./ClimateEffects";
import { CameraRig, SceneLighting } from "./CameraRig";
import { useStoryState } from "../animation/ScrollProvider";

export function FarmIsland({ allowParticles }: { allowParticles: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const story = useStoryState();

  useFrame((_, delta) => {
    const g = groupRef.current;
    if (!g) return;
    timeRef.current += Math.min(delta, 0.05);
    const t = timeRef.current;
    const s = story.current;
    const explode = s.explode !== null ? Number(s.explode) : s.manualLayer !== null ? Math.min(1, s.manualLayer / 4) : s.soilExplode;
    const pointerFactor = s.slotHovered ? 0.55 : 0.22;
    const pitchFactor = s.slotHovered ? 0.22 : 0.08;
    const rollFactor = s.slotHovered ? 0.08 : 0.025;

    g.rotation.y = THREE.MathUtils.lerp(
      g.rotation.y,
      (s.angle * Math.PI) / 180 + 0.25 + Math.sin(t * 0.22) * 0.07 + s.pointerX * pointerFactor + s.heroProgress * 1.2 + explode * 0.92,
      0.08,
    );
    g.rotation.x = THREE.MathUtils.lerp(
      g.rotation.x,
      0.05 + s.heroProgress * 0.14 - s.pointerY * pitchFactor,
      0.08,
    );
    g.rotation.z = THREE.MathUtils.lerp(
      g.rotation.z,
      -s.pointerX * rollFactor,
      0.08,
    );
    const targetScale = s.zoom * (s.slotHovered ? 1.24 : 1.18);
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, targetScale, 0.1));
    g.position.y = THREE.MathUtils.lerp(
      g.position.y,
      Math.sin(t * 0.85) * 0.04 + (s.slotHovered ? 0.06 : 0),
      0.1,
    );
  });

  return (
    <group>
      <SceneLighting />
      <CameraRig />
      <group ref={groupRef}>
        <CropInstances />
        <SoilLayers />
        <RootSystem />
        <ClimateEffects allowParticles={allowParticles} />
      </group>
    </group>
  );
}
