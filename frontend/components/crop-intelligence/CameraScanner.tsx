"use client";
import { useEffect, useState } from "react";
import {
  Camera,
  Flashlight,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Smartphone,
  SwitchCamera,
  ZoomIn,
} from "lucide-react";
import { useCamera } from "../../hooks/useCamera";
import type { Translate } from "../../app/panels";

export function CameraScanner({
  t,
  selectedFile,
  previewUrl,
  onCapture,
  onFallbackFile,
  onClear,
}: {
  t: Translate;
  selectedFile?: File;
  previewUrl: string;
  onCapture: (file: File) => void;
  onFallbackFile: (file?: File) => void;
  onClear: () => void;
}) {
  const cam = useCamera();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (selectedFile) cam.stop();
  }, [selectedFile, cam.stop]);

  const errorText =
    cam.errorCode === "denied"
      ? t("cameraDeniedHint")
      : cam.errorCode === "https_required"
        ? t("cameraHttpsHint")
        : cam.errorCode === "no_device"
          ? t("cameraUnavailableHint")
          : cam.errorCode === "in_use"
            ? t("cameraInUseHint")
            : cam.errorDetail || t("cameraQualityTips");

  return (
    <div className={`km-camera-box ${expanded ? "is-fullscreen" : ""}`}>
      {selectedFile && previewUrl ? (
        <div className="km-captured-preview">
          <img src={previewUrl} alt={t("photo")} className="km-camera-still" />
          <div className="buttons km-captured-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                onClear();
                void cam.start();
              }}
            >
              <RotateCcw size={15} /> {t("retakePhoto")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="km-camera-viewport">
            <video ref={cam.videoRef} playsInline muted autoPlay className="km-camera-video" />
            {cam.status === "active" && (
              <div className="km-camera-reticle" aria-hidden="true">
                <i className="km-reticle-corner tl" />
                <i className="km-reticle-corner tr" />
                <i className="km-reticle-corner bl" />
                <i className="km-reticle-corner br" />
                <span>{t("alignLeafHint")}</span>
              </div>
            )}
            {cam.status !== "active" && (
              <div className="km-camera-overlay">
                <span className="km-camera-badge" aria-hidden="true">
                  <Camera size={24} />
                </span>
                <p>{errorText}</p>
                <div className="km-camera-overlay-actions">
                  <button
                    type="button"
                    onClick={() => void cam.start()}
                    disabled={cam.status === "requesting"}
                  >
                    <Camera size={16} />
                    {cam.status === "requesting" ? t("loading") : t("startCamera")}
                  </button>
                  <label className="km-native-cam-btn">
                    <Smartphone size={16} />
                    <span>{t("openDeviceCamera")}</span>
                    <input
                      type="file"
                      capture="environment"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => onFallbackFile(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          {cam.status === "active" && (
            <div className="km-camera-toolbar">
              <button
                type="button"
                className="km-shutter-btn"
                onClick={async () => {
                  const file = await cam.captureFrame();
                  if (file) onCapture(file);
                }}
              >
                <Camera size={18} /> {t("captureFrame")}
              </button>
              <button type="button" className="secondary" onClick={() => void cam.switchCamera()}>
                <SwitchCamera size={16} /> {t("switchCamera")}
              </button>
              {cam.torchSupported && (
                <button
                  type="button"
                  className={cam.torchOn ? "" : "secondary"}
                  onClick={() => void cam.toggleTorch()}
                  aria-label="Flash"
                >
                  <Flashlight size={16} />
                </button>
              )}
              <button
                type="button"
                className="secondary"
                onClick={() => setExpanded((e) => !e)}
                aria-label="Fullscreen"
              >
                <Maximize2 size={16} />
              </button>
              <button type="button" className="secondary" onClick={() => cam.stop()}>
                <RefreshCw size={15} /> {t("stopSpeak")}
              </button>
            </div>
          )}

          {cam.status === "active" && cam.zoomRange && (
            <label className="km-camera-zoom">
              <span>
                <ZoomIn size={14} /> {t("zoom")} ({cam.zoom.toFixed(1)}x)
              </span>
              <input
                type="range"
                min={cam.zoomRange.min}
                max={cam.zoomRange.max}
                step={cam.zoomRange.step}
                value={cam.zoom}
                onChange={(e) => void cam.updateZoom(Number(e.target.value))}
              />
            </label>
          )}

          {cam.devices.length > 1 && cam.status === "active" && (
            <label className="km-camera-device-select">
              {t("camera")}
              <select value={cam.activeDeviceId} onChange={(e) => void cam.selectDevice(e.target.value)}>
                {cam.devices.map((dev, idx) => (
                  <option key={dev.deviceId || idx} value={dev.deviceId}>
                    {dev.label || `${t("camera")} ${idx + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
    </div>
  );
}
