import type { Case } from "../app/types";

export interface PairState {
  id: number;
  expires: number;
  farm_id: number;
  farm_name: string;
  district?: string;
  crop: string;
  weather_summary?: {
    temp?: number;
    rain?: number;
    humidity?: number;
    wind?: number;
    fetched?: string;
  } | null;
  status: "waiting" | "connected" | "captured" | "uploading" | "analyzing" | "completed" | "failed" | "expired" | "cancelled";
  observation: Pick<Case, "id" | "screening" | "created" | "reply" | "reviewer" | "read"> | null;
}

export function mobileLink(base: string, locale: string, token: string) {
  try {
    const url = new URL(base);
    if (!["http:", "https:"].includes(url.protocol) || /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(url.hostname)) return "";
    return new URL(`/${locale}/scan#token=${encodeURIComponent(token)}`, url.origin).href;
  } catch { return ""; }
}
