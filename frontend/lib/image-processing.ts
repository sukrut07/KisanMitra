export const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
]);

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

function hasAllowedExtension(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png") ||
    name.endsWith(".webp") ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

async function decodeSource(file: File): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; close: () => void } | null> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        close: () => bitmap.close(),
      };
    } catch {
      try {
        const bitmap = await createImageBitmap(file);
        return {
          width: bitmap.width,
          height: bitmap.height,
          draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
          close: () => bitmap.close(),
        };
      } catch {
        // Fall through to HTMLImageElement decoding for mobile Safari/Android WebViews.
      }
    }
  }

  if (typeof Image === "undefined" || typeof URL === "undefined") {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        close: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function encodeCanvasJpeg(
  source: { width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void },
  maxEdge: number,
  quality: number,
): Promise<Blob | null> {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  const width = Math.max(64, Math.round(source.width * scale));
  const height = Math.max(64, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  source.draw(ctx, width, height);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Downscale overly large camera captures while keeping clear leaf detail under the 5 MB backend cap.
 */
export async function normalizeCapturedImage(file: File): Promise<File> {
  const normalizedType = file.type.toLowerCase();
  const heic = isHeicFile(file);

  if (normalizedType && !heic && !SUPPORTED_IMAGE_TYPES.has(normalizedType)) {
    throw new UnsupportedImageFormatError("Please select a JPEG, PNG, or WebP leaf photograph.");
  }
  if (!normalizedType && !hasAllowedExtension(file)) {
    throw new UnsupportedImageFormatError("Please select a JPEG, PNG, or WebP leaf photograph.");
  }

  // Keep modest test fixtures and normal web uploads intact when canvas isn't available.
  if (!heic && normalizedType !== "image/jpg" && file.size <= 1.8 * 1024 * 1024 && typeof createImageBitmap !== "function") {
    return file;
  }
  if (typeof document === "undefined") {
    if (heic) {
      throw new UnsupportedImageFormatError(
        "HEIC/HEIF photos are not supported directly; export or capture as JPEG, PNG, or WebP.",
      );
    }
    return file;
  }

  const decoded = await decodeSource(file);
  if (!decoded) {
    if (heic) {
      throw new UnsupportedImageFormatError(
        "HEIC/HEIF photos are not supported directly; export or capture as JPEG, PNG, or WebP.",
      );
    }
    return file;
  }

  try {
    if (!heic && normalizedType === "image/jpeg" && Math.max(decoded.width, decoded.height) <= 1600 && file.size <= 2 * 1024 * 1024) {
      return file;
    }

    const attempts: Array<[number, number]> = [
      [1600, 0.9],
      [1400, 0.82],
      [1200, 0.72],
    ];
    let blob: Blob | null = null;
    for (const [edge, quality] of attempts) {
      const candidate = await encodeCanvasJpeg(decoded, edge, quality);
      if (candidate) {
        blob = candidate;
        if (candidate.size <= 4.2 * 1024 * 1024) break;
      }
    }
    if (!blob) {
      if (heic) {
        throw new UnsupportedImageFormatError(
          "HEIC/HEIF photos are not supported directly; export or capture as JPEG, PNG, or WebP.",
        );
      }
      return file;
    }
    const safeName = file.name.replace(/\.[^.]+$/, "") || "crop-capture";
    return new File([blob], `${safeName}.jpg`, { type: "image/jpeg" });
  } finally {
    decoded.close();
  }
}
