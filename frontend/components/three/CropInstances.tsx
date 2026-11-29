"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useStoryState } from "../animation/ScrollProvider";

const BLADE_COUNT = 2800;

function seededRand(seedInit = 741) {
  let seed = seedInit;
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}

export function fieldBoundary(a: number) {
  return (
    (1.92 + 0.1 * Math.sin(3 * a) + 0.055 * Math.sin(7 * a) + 0.02 * Math.cos(15 * a)) /
    Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 0.25)
  );
}

export function fieldRelief(x: number, z: number) {
  return 0.04 * Math.sin(x * 3 + z) + 0.055 * Math.sin(z * 2.2) + 0.03 * Math.sin(x * 16);
}

export function CropInstances() {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const stalksRef = useRef<THREE.InstancedMesh>(null);
  const fruitsRef = useRef<THREE.InstancedMesh>(null);
  const canopyGroupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);
  const story = useStoryState();

  const { geometry, material, baseTransforms, stalkGeo, stalkMat, fruitGeo, fruitMat, stalkTransforms, fruitTransforms } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(0.052, 0.25, 1, 4);
    geom.translate(0, 0.125, 0);
    const vertices = geom.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const h = vertices.getY(i) / 0.25;
      vertices.setXYZ(i, vertices.getX(i) * (1 - 0.9 * h), h * 0.25, 0.068 * h * h);
    }
    geom.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.02,
    });
    const rand = seededRand(919);
    const transforms: { x: number; y: number; z: number; sx: number; sy: number; rotY: number; phase: number; color: THREE.Color }[] = [];
    const palette = [0x849e39, 0x6b8c2e, 0xa7ac48, 0x546e2b, 0x99b84f];

    let attempts = 0;
    while (transforms.length < BLADE_COUNT && attempts < 14000) {
      attempts++;
      const x = (rand() - 0.5) * 4.4;
      const z = (rand() - 0.5) * 3.8;
      const a = Math.atan2(z / 0.85, x);
      if (Math.hypot(x, z / 0.85) > fieldBoundary(a) - 0.08) continue;
      const rowWave = Math.sin(x * 16 + 0.5 * Math.sin(z));
      const y = Math.max(0.02, fieldRelief(x, z)) + 0.01;
      const scaleH = (0.58 + rand() * 0.98) * (rowWave < -0.4 ? 0.45 : 1.0);
      const color = new THREE.Color(palette[Math.floor(rand() * palette.length)]);
      color.multiplyScalar(0.82 + rand() * 0.35);
      transforms.push({
        x,
        y,
        z,
        sx: 0.72 + rand() * 0.65,
        sy: scaleH,
        rotY: rand() * Math.PI * 2,
        phase: x * 1.4 + z * 0.9,
        color,
      });
    }

    // Cultivated contour crop rows (miniature branching stalks + ripe cherry-tomato/botanical buds).
    const sGeo = new THREE.CylinderGeometry(0.014, 0.024, 0.36, 7);
    sGeo.translate(0, 0.18, 0);
    const sMat = new THREE.MeshStandardMaterial({ color: 0x4f7f29, roughness: 0.8 });
    const fGeo = new THREE.SphereGeometry(0.036, 10, 8);
    const fMat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05 });

    const rows: { x: number; y: number; z: number; sy: number }[] = [];
    const buds: { x: number; y: number; z: number; color: THREE.Color }[] = [];
    for (let rx = -1.2; rx <= 1.25; rx += 0.48) {
      for (let rz = -1.0; rz <= 1.0; rz += 0.32) {
        const x = rx + (rand() - 0.5) * 0.08;
        const z = rz + (rand() - 0.5) * 0.08;
        const a = Math.atan2(z / 0.85, x);
        if (Math.hypot(x, z / 0.85) > fieldBoundary(a) - 0.25) continue;
        const y = Math.max(0.02, fieldRelief(x, z));
        const sy = 0.82 + rand() * 0.42;
        rows.push({ x, y, z, sy });
        if (rand() > 0.3) {
          const budCol = new THREE.Color(rand() > 0.35 ? 0xd95338 : 0xe9b44c);
          buds.push({ x: x + (rand() - 0.5) * 0.05, y: y + 0.26 * sy, z: z + (rand() - 0.5) * 0.05, color: budCol });
        }
      }
    }

    return {
      geometry: geom,
      material: mat,
      baseTransforms: transforms,
      stalkGeo: sGeo,
      stalkMat: sMat,
      fruitGeo: fGeo,
      fruitMat: fMat,
      stalkTransforms: rows,
      fruitTransforms: buds,
    };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (mesh) {
      baseTransforms.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.scale.set(item.sx, item.sy, item.sx);
        dummy.rotation.set(0, item.rotY, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, item.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    const stalks = stalksRef.current;
    if (stalks) {
      stalkTransforms.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.scale.set(1, item.sy, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        stalks.setMatrixAt(i, dummy.matrix);
      });
      stalks.instanceMatrix.needsUpdate = true;
    }

    const fruits = fruitsRef.current;
    if (fruits) {
      fruitTransforms.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z);
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        fruits.setMatrixAt(i, dummy.matrix);
        fruits.setColorAt(i, item.color);
      });
      fruits.instanceMatrix.needsUpdate = true;
      if (fruits.instanceColor) fruits.instanceColor.needsUpdate = true;
    }

    return () => {
      geometry.dispose();
      material.dispose();
      stalkGeo.dispose();
      stalkMat.dispose();
      fruitGeo.dispose();
      fruitMat.dispose();
    };
  }, [baseTransforms, stalkTransforms, fruitTransforms, dummy, geometry, material, stalkGeo, stalkMat, fruitGeo, fruitMat]);

  useFrame((_, delta) => {
    const g = canopyGroupRef.current;
    if (!g) return;
    timeRef.current += Math.min(delta, 0.05);
    const t = timeRef.current;
    const explode = story.current.explode !== null ? Number(story.current.explode) : story.current.soilExplode;
    g.rotation.z = Math.sin(t * 1.1) * 0.012;
    g.position.y = THREE.MathUtils.lerp(g.position.y, 0.22 * explode, 0.1);
  });

  return (
    <group ref={canopyGroupRef}>
      <instancedMesh ref={meshRef} args={[geometry, material, baseTransforms.length]} />
      <instancedMesh ref={stalksRef} args={[stalkGeo, stalkMat, stalkTransforms.length]} />
      <instancedMesh ref={fruitsRef} args={[fruitGeo, fruitMat, fruitTransforms.length]} />
    </group>
  );
}
