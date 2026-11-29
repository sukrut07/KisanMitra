"use client";
import { useState } from "react";
import { ChevronRight, ImagePlus, Trash2, UploadCloud } from "lucide-react";
import type { Translate } from "../../app/panels";

export function ImageUpload({
  t,
  selectedFile,
  previewUrl,
  formatError,
  onSelectFile,
  onClear,
}: {
  t: Translate;
  selectedFile?: File;
  previewUrl: string;
  formatError: string;
  onSelectFile: (file?: File) => void;
  onClear: () => void;
}) {
  const [dragging, setDragging] = useState(false);

  return (
    <div className="km-upload-wrap">
      <div
        className={`km-dropzone ${dragging ? "is-dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onSelectFile(e.dataTransfer.files?.[0]);
        }}
      >
        <UploadCloud size={22} />
        <p>{t("uploadDropHint")}</p>
        <label className="km-upload-picker">
          {t("photo")}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,.heic,.heif"
            onChange={(e) => onSelectFile(e.target.files?.[0])}
          />
        </label>
        <small>JPEG · PNG · WebP (&le; 5 MB)</small>
      </div>

      {formatError && (
        <div role="alert" className="error">
          {formatError}
        </div>
      )}

      {selectedFile && previewUrl && (
        <div className="km-upload-preview-card">
          <img src={previewUrl} width="144" alt={t("photo")} />
          <div>
            <b>{selectedFile.name}</b>
            <small>{Math.round(selectedFile.size / 1024)} KB</small>
            <div className="buttons">
              <button type="button" className="secondary" onClick={onClear}>
                <Trash2 size={14} /> {t("remove")}
              </button>
            </div>
          </div>
        </div>
      )}

      <details>
        <summary className="km-details-summary">
          <ChevronRight size={14} className="km-details-arrow" />
          <ImagePlus size={14} />
          <span>{t("otherPhotos")}</span>
        </summary>
        {["plant", "detail", "field"].map((v) => (
          <label key={v}>
            {t(v + "Photo")}
            <input type="file" name={v + "_photo"} accept="image/png,image/jpeg,image/webp" />
          </label>
        ))}
      </details>
    </div>
  );
}
