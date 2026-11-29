"use client";
import { useEffect, useState } from "react";

export type DeviceCapability = {
  tier: "high" | "medium" | "low";
  allowParticles: boolean;
  dprMax: number;
  isDesktopWidth: boolean;
};

export function useDeviceCapability(): DeviceCapability {
  const [cap, setCap] = useState<DeviceCapability>({
    tier: "medium",
    allowParticles: true,
    dprMax: 1.5,
    isDesktopWidth: false,
  });

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 740px)");
    const compute = () => {
      const cores = navigator.hardwareConcurrency || 4;
      const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
      const low = cores <= 2 || mem <= 2;
      const high = cores >= 6 && mem >= 8 && mq.matches;
      setCap({
        tier: low ? "low" : high ? "high" : "medium",
        allowParticles: !low,
        dprMax: low ? 1 : high ? 1.6 : 1.35,
        isDesktopWidth: mq.matches,
      });
    };
    compute();
    mq.addEventListener("change", compute);
    return () => mq.removeEventListener("change", compute);
  }, []);

  return cap;
}
