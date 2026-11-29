"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStoryState } from "../animation/ScrollProvider";

const RAIN_COUNT = 180;

export function RainParticles({ enabled = true }: { enabled?: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const timeRef = useRef(0);
  const story = useStoryState();

  const { geometry, material, drops } = useMemo(() => {
    const geom = new THREE.CylinderGeometry(0.0022, 0.0058, 0.18, 6);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xc6f2a2,
      transparent: true,
      opacity: 0.0,
    });
    const list = Array.from({ length: RAIN_COUNT }, (_, i) => ({
      x: ((i * 37) % 100) / 28 - 1.75,
      z: ((i * 53) % 100) / 34 - 1.45,
      yOffset: ((i * 19) % 100) / 70,
      speed: 2.6 + (i % 5) * 0.35,
    }));
    return { geometry: geom, material: mat, drops: list };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    if (!enabled || !meshRef.current) return;
    timeRef.current += Math.min(delta, 0.05);
    const activeRain =
      story.current.manualRain !== null
        ? story.current.manualRain
          ? 1
          : 0
        : story.current.climateRain;

    material.opacity = THREE.MathUtils.lerp(
      material.opacity,
      activeRain > 0.14 ? Math.min(0.42, activeRain * 0.45) : 0,
      0.08,
    );
    if (material.opacity < 0.015) return;

    const t = timeRef.current;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const cycle = (t * d.speed + d.yOffset) % 1.42;
      const y = 1.44 - cycle;
      // Taper cleanly at cloud emergence and soil impact so nothing clips at bounds.
      const envelope = Math.min(1, Math.max(0.05, Math.min(cycle * 3.5, (1.42 - cycle) * 4.2)));
      dummy.position.set(d.x, y, d.z);
      dummy.scale.set(1, envelope, 1);
      dummy.rotation.set(0, 0, -0.07);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (!enabled) return null;
  return <instancedMesh ref={meshRef} args={[geometry, material, RAIN_COUNT]} />;
}

const CLOUD_PUFFS: { pos: [number, number, number]; r: number }[] = [
  { pos: [-0.82, 0.02, 0.05], r: 0.27 },
  { pos: [-0.48, 0.14, 0.12], r: 0.36 },
  { pos: [-0.1, 0.19, -0.02], r: 0.41 },
  { pos: [0.3, 0.11, 0.08], r: 0.33 },
  { pos: [0.64, -0.01, -0.04], r: 0.24 },
  { pos: [-0.26, 0.03, -0.22], r: 0.28 },
  { pos: [0.16, 0.04, 0.24], r: 0.26 },
];

export function ClimateEffects({ allowParticles = true }: { allowParticles?: boolean }) {
  const cloudsRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const story = useStoryState();

  const puffMaterials = useMemo(() => {
    return CLOUD_PUFFS.map(
      (_, i) =>
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? "#eef3e8" : "#dce6dc",
          transparent: true,
          opacity: 0.36,
          roughness: 0.98,
        }),
    );
  }, []);

  useEffect(() => {
    return () => {
      puffMaterials.forEach((m) => m.dispose());
    };
  }, [puffMaterials]);

  useFrame((_, delta) => {
    if (!cloudsRef.current) return;
    timeRef.current += Math.min(delta, 0.05);
    const t = timeRef.current;
    const rainFactor =
      story.current.manualRain !== null
        ? story.current.manualRain
          ? 1
          : 0
        : story.current.climateRain;
    cloudsRef.current.position.x = Math.sin(t * 0.22) * 0.28;
    cloudsRef.current.position.y = THREE.MathUtils.lerp(cloudsRef.current.position.y, 1.22 - rainFactor * 0.06, 0.06);
    cloudsRef.current.scale.setScalar(THREE.MathUtils.lerp(cloudsRef.current.scale.x, 0.44 + rainFactor * 0.14, 0.06));
    const targetOpacity = rainFactor > 0.08 ? Math.min(0.62, 0.16 + rainFactor * 0.46) : 0;
    const dryCol = new THREE.Color("#f0f4ea");
    const stormCol = new THREE.Color("#93a8a1");
    puffMaterials.forEach((m) => {
      m.opacity = THREE.MathUtils.lerp(m.opacity, targetOpacity, 0.08);
      m.color.lerpColors(dryCol, stormCol, rainFactor);
    });
    cloudsRef.current.visible = puffMaterials[0].opacity > 0.01;
  });

  return (
    <group>
      <group ref={cloudsRef} position={[0, 1.22, -0.25]} visible={false}>
        {CLOUD_PUFFS.map((puff, idx) => (
          <mesh key={idx} position={puff.pos} material={puffMaterials[idx]}>
            <sphereGeometry args={[puff.r, 24, 18]} />
          </mesh>
        ))}
      </group>
      <RainParticles enabled={allowParticles} />
    </group>
  );
}
