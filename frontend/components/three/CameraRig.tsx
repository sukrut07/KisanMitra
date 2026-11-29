"use client";
import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useStoryState } from "../animation/ScrollProvider";

export function SceneLighting() {
  const dirRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const story = useStoryState();

  useFrame(() => {
    const rain =
      story.current.manualRain !== null
        ? story.current.manualRain
          ? 1
          : 0
        : story.current.climateRain;
    if (dirRef.current) {
      dirRef.current.intensity = THREE.MathUtils.lerp(2.7, 1.45, rain);
      dirRef.current.color.lerpColors(
        new THREE.Color(0xffe6af),
        new THREE.Color(0xb6d0c8),
        rain,
      );
    }
    if (hemiRef.current) {
      hemiRef.current.intensity = THREE.MathUtils.lerp(2.0, 1.5, rain);
    }
  });

  return (
    <>
      <hemisphereLight ref={hemiRef} args={[0xfff4d4, 0x5c5340, 2.0]} />
      <directionalLight ref={dirRef} position={[-4.5, 6.2, 3.8]} intensity={2.7} color={0xffe6af} />
    </>
  );
}

export function CameraRig() {
  const { camera } = useThree();
  const story = useStoryState();
  const lookTarget = useRef(new THREE.Vector3(0, -0.35, 0));

  useFrame(() => {
    const s = story.current;
    const explode = s.explode !== null ? Number(s.explode) : s.manualLayer !== null ? Math.min(1, s.manualLayer / 4) : s.soilExplode;
    const rain = s.manualRain !== null ? (s.manualRain ? 1 : 0) : s.climateRain;
    const scrollPull = Math.min(1, s.heroProgress) * 0.45;
    const net = s.networkZoom;
    const hoverShift = s.slotHovered ? 0.35 : 0.16;

    const targetPos = new THREE.Vector3(
      3.35 - explode * 0.45 + rain * 0.25 + s.pointerX * hoverShift,
      1.55 - explode * 0.38 + rain * 0.18 + scrollPull * 0.22 + net * 1.1 - s.pointerY * (hoverShift * 0.65),
      4.75 - explode * 0.55 - scrollPull * 0.25 + net * 1.4,
    );
    camera.position.lerp(targetPos, 0.08);

    const desiredLook = new THREE.Vector3(0, -0.32 - explode * 0.28 + rain * 0.12, 0);
    lookTarget.current.lerp(desiredLook, 0.08);
    camera.lookAt(lookTarget.current);
  });

  return null;
}
