"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { FarmIsland } from "./FarmIsland";
import { SceneFallback } from "./SceneFallback";
import { useSceneVisibility } from "../../hooks/useSceneVisibility";

// Replace R3F v9's internal deprecated THREE.Clock construction log with a live THREE.Timer adapter.
let consolePatched = false;
function installThreeTimerWarningFilter() {
  if (consolePatched || typeof window === "undefined") return;
  consolePatched = true;
  const setFn = (THREE as unknown as { setConsoleFunction?: (fn: (type: "log" | "warn" | "error", msg: string, ...rest: unknown[]) => void) => void }).setConsoleFunction;
  if (typeof setFn === "function") {
    setFn((type, message, ...params) => {
      if (type === "warn" && message.includes("Clock: This module has been deprecated")) return;
      const fn = console[type] || console.log;
      fn(message, ...params);
    });
  }
}

installThreeTimerWarningFilter();

export function FarmCanvas({
  dprMax = 1.5,
  allowParticles = true,
}: {
  dprMax?: number;
  allowParticles?: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<{ dispose?: () => void } | null>(null);
  const visible = useSceneVisibility(hostRef);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    return () => {
      setContextLost(false);
      timerRef.current?.dispose?.();
      timerRef.current = null;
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
          onCreated={(state) => {
            state.gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              setContextLost(true);
            });
            const TimerCtor = (THREE as unknown as { Timer?: new () => { connect: (doc: Document) => void; dispose: () => void; reset: () => void; update: (ts?: number) => void; getDelta: () => number; getElapsed: () => number } }).Timer;
            if (TimerCtor) {
              timerRef.current?.dispose?.();
              const timer = new TimerCtor();
              timer.connect(document);
              timerRef.current = timer;
              const adapter = {
                autoStart: true,
                startTime: 0,
                oldTime: 0,
                elapsedTime: 0,
                running: true,
                start() {
                  timer.reset();
                  this.running = true;
                },
                stop() {
                  this.running = false;
                },
                getElapsedTime() {
                  return timer.getElapsed();
                },
                getDelta() {
                  timer.update();
                  const dt = timer.getDelta();
                  this.oldTime = this.elapsedTime;
                  this.elapsedTime = timer.getElapsed();
                  return dt;
                },
              };
              state.set({ clock: adapter as unknown as THREE.Clock });
            }
          }}
        >
          <FarmIsland allowParticles={allowParticles} />
        </Canvas>
      </Suspense>
    </div>
  );
}

export default FarmCanvas;
