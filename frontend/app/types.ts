export type FarmPerson = {
  name: string;
  role: "farmer" | "family" | "extension";
  contact?: string;
};

export type Farm = {
  id: number;
  name: string;
  area: number;
  district: string;
  soil: string;
  irrigation: string;
  lat: number;
  lon: number;
  people?: FarmPerson[] | null;
};

export type Cycle = {
  id: number;
  farm_id: number;
  crop: string;
  variety: string;
  sown: string;
};

export type ScreeningCandidate = {
  label: string;
  score: number;
};

export type Case = {
  id: number;
  farm_id: number;
  cycle_id: number;
  note: string;
  created: number;
  reply: string | null;
  reviewer: string | null;
  read: boolean;
  priority?: string | null;
  follow_up_requested?: boolean | null;
  validation_status?: string | null;
  validation_notes?: string | null;
  supporting_sources?: string | null;
  reviewed_at?: number | null;
  screening: {
    source?: string;
    status: string;
    label?: string;
    confidence?: number;
    threshold?: number;
    inference_ms?: number;
    version?: string;
    predicted_crop_hint?: string | null;
    quality_warnings?: string[];
    top_candidates?: ScreeningCandidate[];
    limitations?: string;
    reason?: string;
  };
};

export type Reading = {
  parameter: string;
  value: number | string;
  unit: string;
};

export type AlertItem = {
  id: number;
  farm_id: number;
  kind: string;
  severity: string;
  dedup_key: string;
  title: string;
  message: string;
  payload: Record<string, unknown>;
  read: boolean;
  created: number;
};

export type CalendarRevision = {
  id: number;
  farm_id: number;
  action_id: number;
  original_due: string;
  updated_due: string;
  reason: string;
  evidence: Record<string, unknown>;
  confirmed: boolean;
  created: number;
};

export type State = {
  events: { id: number; farm_id: number; kind: string; reference: number; created: number }[];
  photos: { id: number; case_id: number; view: string }[];
  diary: { id: number; farm_id: number; kind: string; note: string; occurred: string }[];
  soil_reports: {
    id: number;
    farm_id: number;
    source: string;
    measured: string;
    values: Reading[];
    mime?: string;
  }[];
  alerts?: AlertItem[];
  revisions?: CalendarRevision[];
  user: { name: string; id: number; role: string; org: string };
  farms: Farm[];
  cycles: Cycle[];
  cases: Case[];
  actions: {
    id: number;
    farm_id: number;
    kind: string;
    due: string;
    original_due?: string | null;
    done: boolean;
    status?: string | null;
    status_reason?: string | null;
    completed_at?: number | null;
    stage?: string | null;
    details?: string | null;
  }[];
  stats: { farms: number; area: number; pending: number; done: number };
};

export type Weather = {
  days: { date: string; temp: number; rain: number; et0: number }[];
  hours?: { time: string; temp: number; humidity: number; rain_probability: number; wind: number }[];
  status: string;
  source: string;
  fetched: string;
  advice: string | null;
};

export type FarmTwin = {
  farm: Farm;
  active_cycle: Cycle | null;
  crop_stage: {
    crop: string;
    scientific: string;
    family: string;
    vision_supported: boolean;
    days_after_sowing: number;
    duration_days: number;
    progress_pct: number;
    stage: string;
    kc: number;
    kc_source: string;
  } | null;
  weather: {
    fetched: string;
    source: string;
    days: { date: string; temp: number; rain: number; et0: number }[];
    note: string;
  } | null;
  soil_profile: {
    declared_type: string;
    confirmed_report: {
      id: number;
      source: string;
      measured: string | null;
      values: Reading[];
    } | null;
  };
  water_budget: {
    window_days: number;
    estimated_demand_litres: number;
    recorded_irrigation_litres: number;
    balance_litres: number;
    assumptions: { efficiency: number; effective_rainfall_factor: number; source: string };
    recent_logs: { id: number; litres: number; method: string; occurred: string; note: string }[];
    irrigation_diary_count: number;
  };
  calendar: {
    actions: State["actions"];
    revisions: CalendarRevision[];
  };
  observations: Case[];
  alerts: AlertItem[];
  events: State["events"];
};

export function formatAccountTag(value: string, demoLabel: string) {
  return value.startsWith("Demo-") ? `${demoLabel} · #${value.slice(5, 11)}` : value;
}

export function workspaceUrl(path: string) {
  const role = typeof document !== "undefined" && document.documentElement.dataset.demoRole;
  return "/api/v1" + path + (role && !path.startsWith("/demo/") ? (path.includes("?") ? "&" : "?") + "workspace=" + role : "");
}

export async function api<T>(path: string, data?: object, method?: "POST" | "PUT" | "PATCH"): Promise<T> {
  const form = data instanceof FormData;
  const r = await fetch(workspaceUrl(path), {
    method: method || (data ? "POST" : "GET"),
    cache: "no-store",
    headers: data && !form ? { "Content-Type": "application/json" } : {},
    body: data ? (form ? data : JSON.stringify(data)) : undefined,
  });
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    throw Object.assign(
      new Error(
        typeof body.detail === "string" ? body.detail : "Please check your entries.",
      ),
      { status: r.status },
    );
  }
  return r.json();
}
