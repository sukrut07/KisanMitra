"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { FarmIsland } from "./FarmIsland";
import { SceneFallback } from "./SceneFallback";
import { useSceneVisibility } from "../../hooks/useSceneVisibility";

export function FarmCanvas({
  dprMax = 1.5,
  allowParticles = true,
}: {
  dprMax?: number;
  allowParticles?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const visible = useSceneVisibility(hostRef);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    return () => {
      setContextLost(false);
    };
  }, []);

  if (contextLost) {
    return <SceneFallback />;
  }

  return (
    <div ref={hostRef} className="farm-canvas-host" aria-hidden="true">
      <Suspense fallback={<SceneFallback />}>
        <Canvas
          dpr={[1, dprMax]}
          camera={{ position: [3.35, 1.55, 4.75], fov: 36, near: 0.1, far: 60 }}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          frameloop={visible ? "always" : "demand"}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              setContextLost(true);
            });
          }}
        >
          <FarmIsland allowParticles={allowParticles} />
        </Canvas>
      </Suspense>
    </div>
  );
}

export default FarmCanvas;
