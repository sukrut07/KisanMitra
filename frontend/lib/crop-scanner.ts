import type { Translate } from "../app/panels";

export interface DemoCropSample {
  sample_id: string;
  crop: string;
  expected_dataset_label: string;
  asset_path: string;
  dataset_name: string;
  source_url: string;
  license: string;
  attribution: string;
  source_revision?: string;
}

const CONDITION_MAP: Record<string, string> = {
  "early blight": "Early Blight",
  "late blight": "Late Blight",
  "bacterial spot": "Bacterial Spot",
  "leaf mold": "Leaf Mold",
  "septoria leaf spot": "Septoria Leaf Spot",
  "spider mites two spotted spider mite": "Two-Spotted Spider Mite",
  "target spot": "Target Spot",
  "tomato yellowleaf curl virus": "Tomato Yellow Leaf Curl Virus",
  "tomato mosaic virus": "Tomato Mosaic Virus",
  healthy: "Healthy Foliage",
};

export function formatScreeningLabel(rawSlug: string | undefined, t: Translate): string {
  if (!rawSlug) return "";
  const [cropPart, ...rest] = rawSlug.split("/");
  const condRaw = rest.join("/").trim();
  const cropLabel = cropPart ? t(cropPart) : "";
  if (!condRaw) return rawSlug;
  const normalized = CONDITION_MAP[condRaw.toLowerCase()] || condRaw.replace(/\b\w/g, (ch) => ch.toUpperCase());
  return cropLabel ? `${cropLabel} — ${t(normalized)}` : t(normalized);
}

export async function loadDemoCrops(): Promise<DemoCropSample[]> {
  const res = await fetch("/demo-crops/manifest.json", { cache: "no-store" });
  if (!res.ok) return [];
  const data = (await res.json()) as { samples?: DemoCropSample[] };
  return data.samples || [];
}

export async function fetchDemoSampleFile(sample: DemoCropSample): Promise<File> {
  const res = await fetch(sample.asset_path);
  if (!res.ok) throw new Error("Unable to load demo crop sample");
  const blob = await res.blob();
  const filename = sample.asset_path.split("/").pop() || `${sample.sample_id}.jpg`;
  return new File([blob], filename, { type: blob.type || "image/jpeg" });
}
