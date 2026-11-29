"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldBoundary, fieldRelief } from "./CropInstances";
import { useStoryState } from "../animation/ScrollProvider";

function buildStratumGeometry(tStart: number, tEnd: number, topColor: number, bottomColor: number) {
  let seed = Math.round(tStart * 1000 + 31);
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const tau = Math.PI * 2;
  const steps = 96;
  const rings = 8;

  const points: number[] = [];
  const colors: number[] = [];
  const c = new THREE.Color();

  const tri = (a: number[], b: number[], d: number[], hex: number, k = 1) => {
    points.push(...a, ...b, ...d);
    c.setHex(hex).multiplyScalar(k);
    for (let i = 0; i < 3; i++) colors.push(c.r, c.g, c.b);
  };

  let prev: number[][] = [];
  for (let j = 0; j <= rings; j++) {
    const t = tStart + (j / rings) * (tEnd - tStart);
    const row: number[][] = [];
    for (let i = 0; i < steps; i++) {
      const a = (i * tau) / steps;
      const r = fieldBoundary(a) * (1 - 0.11 * t - 0.72 * t ** 3);
      const x = r * Math.cos(a);
      const z = r * Math.sin(a) * 0.85;
      const y = fieldRelief(x, z) * (1 - t) - t * 1.75;
      row.push([x, y, z]);
    }
    if (j === 0) {
      const centerY = -tStart * 1.75;
      for (let i = 0; i < steps; i++) {
        tri([0, centerY, 0], row[(i + 1) % steps], row[i], topColor, 0.9 + rand() * 0.1);
      }
    } else {
      const tone = j < rings / 2 ? topColor : bottomColor;
      for (let i = 0; i < steps; i++) {
        const n = (i + 1) % steps;
        const shade = 0.94 + rand() * 0.08;
        tri(prev[i], row[i], prev[n], tone, shade);
        tri(prev[n], row[i], row[n], tone, shade);
      }
    }
    prev = row;
  }

  const endCenterY = -tEnd * 1.75;
  for (let i = 0; i < steps; i++) {
    tri(prev[i], prev[(i + 1) % steps], [0, endCenterY, 0], bottomColor, 0.75);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}

export function SoilLayers() {
  const story = useStoryState();
  const timeRef = useRef(0);
  const topRef = useRef<THREE.Mesh>(null);
  const midRef = useRef<THREE.Mesh>(null);
  const deepRef = useRef<THREE.Mesh>(null);
  const moistureRef = useRef<THREE.Mesh>(null);
  const stonesRef = useRef<THREE.InstancedMesh>(null);

  const layers = useMemo(() => {
    const topGeo = buildStratumGeometry(0.0, 0.28, 0x456024, 0x3b2617);
    const midGeo = buildStratumGeometry(0.28, 0.65, 0x6b472f, 0x543b27);
    const deepGeo = buildStratumGeometry(0.65, 1.0, 0x7b604b, 0x352f27);
    const moistureGeo = new THREE.CylinderGeometry(1.58, 1.32, 0.08, 48);
    const stoneGeo = new THREE.IcosahedronGeometry(0.052, 0);

    const soilMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      side: THREE.DoubleSide,
    });
    const moistureMat = new THREE.MeshStandardMaterial({
      color: 0x66c7b4,
      transparent: true,
      opacity: 0.0,
      roughness: 0.3,
    });
    const stoneMat = new THREE.MeshStandardMaterial({ roughness: 0.95, color: 0x797060 });

    return { topGeo, midGeo, deepGeo, moistureGeo, stoneGeo, soilMat, moistureMat, stoneMat };
  }, []);

  useEffect(() => {
    const stones = stonesRef.current;
    if (stones) {
      let seed = 109;
      const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 120; i++) {
        const a = rand() * Math.PI * 2;
        const t = 0.2 + rand() * 0.65;
        const r = fieldBoundary(a) * (1 - 0.11 * t - 0.72 * t ** 3);
        dummy.position.set(r * Math.cos(a), -t * 1.75, r * Math.sin(a) * 0.85);
        const s = 0.5 + rand() * 1.4;
        dummy.scale.set(s * 1.3, s * 0.65, s);
        dummy.rotation.set(rand(), rand(), rand());
        dummy.updateMatrix();
        stones.setMatrixAt(i, dummy.matrix);
      }
      stones.instanceMatrix.needsUpdate = true;
    }

    return () => {
      layers.topGeo.dispose();
      layers.midGeo.dispose();
      layers.deepGeo.dispose();
      layers.moistureGeo.dispose();
      layers.stoneGeo.dispose();
      layers.soilMat.dispose();
      layers.moistureMat.dispose();
      layers.stoneMat.dispose();
    };
  }, [layers]);

  useFrame((_, delta) => {
    timeRef.current += Math.min(delta, 0.05);
    const t = timeRef.current;
    const manual = story.current.manualLayer;
    const explode = story.current.explode !== null ? Number(story.current.explode) :
      manual !== null
        ? Math.min(1, manual / 4)
        : Math.min(1, Math.max(0, story.current.soilExplode));
    const rainActive = story.current.manualRain !== null ? Number(story.current.manualRain) : story.current.climateRain;
    const showMoisture = story.current.moisture || rainActive > 0.32;

    if (topRef.current) topRef.current.position.y = THREE.MathUtils.lerp(topRef.current.position.y, explode * 0.22, 0.1);
    if (midRef.current) midRef.current.position.y = THREE.MathUtils.lerp(midRef.current.position.y, -explode * 0.25, 0.1);
    if (deepRef.current) deepRef.current.position.y = THREE.MathUtils.lerp(deepRef.current.position.y, -explode * 0.7, 0.1);
    if (stonesRef.current) stonesRef.current.position.y = THREE.MathUtils.lerp(stonesRef.current.position.y, -explode * 0.25, 0.1);
    if (moistureRef.current) {
      moistureRef.current.position.y = -0.28 - (showMoisture ? (t * 0.24) % 0.72 : 0) - explode * 0.18;
      layers.moistureMat.opacity = THREE.MathUtils.lerp(
        layers.moistureMat.opacity,
        story.current.moisture ? 0.68 : rainActive > 0.32 ? 0.45 : 0.0,
        0.1,
      );
    }
  });

  return (
    <group>
      <mesh ref={topRef} geometry={layers.topGeo} material={layers.soilMat} />
      <mesh ref={moistureRef} geometry={layers.moistureGeo} material={layers.moistureMat} />
      <mesh ref={midRef} geometry={layers.midGeo} material={layers.soilMat} />
      <mesh ref={deepRef} geometry={layers.deepGeo} material={layers.soilMat} />
      <instancedMesh ref={stonesRef} args={[layers.stoneGeo, layers.stoneMat, 120]} />
    </group>
  );
}
