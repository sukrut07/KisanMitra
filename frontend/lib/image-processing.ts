export const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export class UnsupportedImageFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsupportedImageFormatError";
  }
}

export function isHeicFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

/**
 * Downscale overly large camera captures while keeping clear leaf detail under the 5 MB backend cap.
 */
export async function normalizeCapturedImage(file: File): Promise<File> {
  if (isHeicFile(file)) {
    throw new UnsupportedImageFormatError(
      "HEIC/HEIF photos are not supported directly; export or capture as JPEG, PNG, or WebP.",
    );
  }
  if (file.type && !SUPPORTED_IMAGE_TYPES.has(file.type)) {
    throw new UnsupportedImageFormatError("Please select a JPEG, PNG, or WebP leaf photograph.");
  }

  // Keep modest test fixtures and normal web uploads intact; re-encode oversized captures.
  if (file.size <= 1.8 * 1024 * 1024 && typeof createImageBitmap !== "function") {
    return file;
  }
  if (typeof document === "undefined" || typeof createImageBitmap !== "function") {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 2 * 1024 * 1024 && file.type === "image/jpeg") {
      bitmap.close();
      return file;
    }

    const width = Math.max(64, Math.round(bitmap.width * scale));
    const height = Math.max(64, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return file;
    const safeName = file.name.replace(/\.[^.]+$/, "") || "crop-capture";
    return new File([blob], `${safeName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
