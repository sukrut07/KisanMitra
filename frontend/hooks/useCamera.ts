"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type CameraStatus = "idle" | "requesting" | "active" | "denied" | "unavailable" | "error";
export type CameraErrorCode = "" | "https_required" | "denied" | "no_device" | "in_use" | "unavailable";

export function useCamera() {
  const generation = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [errorCode, setErrorCode] = useState<CameraErrorCode>("");
  const [errorDetail, setErrorDetail] = useState("");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string>("");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number } | null>(null);
  const [zoom, setZoom] = useState(1);

  const stop = useCallback(() => {
    generation.current++;
    const stream = streamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
    setZoomRange(null);
    setStatus("idle");
  }, []);

  const syncCapabilities = useCallback((track: MediaStreamTrack | undefined) => {
    if (!track || typeof track.getCapabilities !== "function") {
      setTorchSupported(false);
      setZoomRange(null);
      return;
    }
    const caps = track.getCapabilities() as MediaTrackCapabilities & {
      torch?: boolean;
      zoom?: { min: number; max: number; step: number };
    };
    setTorchSupported(Boolean(caps.torch));
    if (caps.zoom && typeof caps.zoom.min === "number" && typeof caps.zoom.max === "number" && caps.zoom.max > caps.zoom.min) {
      setZoomRange({ min: caps.zoom.min, max: caps.zoom.max, step: caps.zoom.step || 0.1 });
      setZoom(caps.zoom.min);
    } else {
      setZoomRange(null);
    }
  }, []);

  const start = useCallback(
    async (opts?: { facing?: "environment" | "user"; deviceId?: string }) => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setStatus("unavailable");
        setErrorCode("https_required");
        setErrorDetail("Live camera preview requires a supported browser over HTTPS or localhost.");
        return;
      }

      // Close any open stream cleanly before starting another.
      const prev = streamRef.current;
      if (prev) {
        prev.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      const request = ++generation.current;
      const nextFacing = opts?.facing || facingMode;
      const targetDevice = opts?.deviceId ?? activeDeviceId;
      setStatus("requesting");
      setErrorCode("");
      setErrorDetail("");

      const acquireStream = async (): Promise<MediaStream> => {
        const primary: MediaTrackConstraints = targetDevice
          ? { deviceId: { exact: targetDevice }, width: { ideal: 1280 }, height: { ideal: 960 } }
          : { facingMode: { ideal: nextFacing }, width: { ideal: 1280 }, height: { ideal: 960 } };
        try {
          return await navigator.mediaDevices.getUserMedia({ video: primary, audio: false });
        } catch (err) {
          const name = err instanceof DOMException ? err.name : "";
          if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
            try {
              return await navigator.mediaDevices.getUserMedia({ video: { facingMode: nextFacing }, audio: false });
            } catch {
              return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            }
          }
          throw err;
        }
      };

      try {
        const stream = await acquireStream();
        if (generation.current !== request) { stream.getTracks().forEach(track => track.stop()); return; }
        streamRef.current = stream;

        const videoEl = videoRef.current;
        if (videoEl) {
          videoEl.setAttribute("playsinline", "true");
          videoEl.muted = true;
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});
        }

        const track = stream.getVideoTracks()[0];
        syncCapabilities(track);
        const settings = track?.getSettings?.();
        if (settings?.deviceId) setActiveDeviceId(settings.deviceId);

        if (navigator.mediaDevices.enumerateDevices) {
          const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          setDevices(all.filter((d) => d.kind === "videoinput"));
        }

        setStatus("active");
      } catch (err) {
        if (generation.current !== request) return;
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setStatus("denied");
          setErrorCode("denied");
          setErrorDetail("Camera permission denied. Allow access in browser settings or upload an image.");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setStatus("unavailable");
          setErrorCode("no_device");
          setErrorDetail("No camera device detected on this device.");
        } else if (name === "NotReadableError" || name === "TrackStartError") {
          setStatus("error");
          setErrorCode("in_use");
          setErrorDetail("Camera is already in use by another application.");
        } else {
          setStatus("unavailable");
          setErrorCode("unavailable");
          setErrorDetail("Unable to start live camera; use image upload or fallback capture.");
        }
      }
    },
    [facingMode, activeDeviceId, syncCapabilities],
  );

  const switchCamera = useCallback(async () => {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    setActiveDeviceId("");
    await start({ facing: next, deviceId: "" });
  }, [facingMode, start]);

  const selectDevice = useCallback(
    async (deviceId: string) => {
      setActiveDeviceId(deviceId);
      await start({ deviceId });
    },
    [start],
  );

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  }, [torchOn, torchSupported]);

  const updateZoom = useCallback(
    async (value: number) => {
      const track = streamRef.current?.getVideoTracks()[0];
      setZoom(value);
      if (!track || !zoomRange) return;
      try {
        await track.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] });
      } catch {
        // Ignore unsupported zoom constraint on desktop browsers.
      }
    },
    [zoomRange],
  );

  const captureFrame = useCallback(async (): Promise<File | null> => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return null;

    if (video.readyState < 2 || video.videoWidth === 0) {
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.addEventListener("loadeddata", done, { once: true });
        setTimeout(done, 500);
      });
    }

    const w = video.videoWidth || 960;
    const h = video.videoHeight || 720;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return null;
    stop();
    return new File([blob], `crop-scan-${Date.now()}.jpg`, { type: "image/jpeg" });
  }, [stop]);

  useEffect(() => {
    return () => {
      generation.current++;
      const stream = streamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  return {
    videoRef,
    status,
    errorCode,
    errorDetail,
    facingMode,
    devices,
    activeDeviceId,
    torchSupported,
    torchOn,
    zoomRange,
    zoom,
    start,
    stop,
    switchCamera,
    selectDevice,
    toggleTorch,
    updateZoom,
    captureFrame,
  };
}
