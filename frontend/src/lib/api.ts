export type Point = { lat: number; lng: number };
export type Usage = "toilet_flushing" | "garden" | "cleaning_laundry" | "all_household";

export type RoofMaterial = { id: string; label: string; runoff_coefficient: number | null };

export type Rainfall = {
  source: string;
  start_year: number;
  end_year: number;
  years_used: number[];
  years_excluded: number[];
  missing_days: number;
  monthly_mm: number[];
  annual_mm: number;
  annual_by_year: Record<string, number>;
};

export type RoofInput = {
  property_name: string;
  address: string;
  latitude: number;
  longitude: number;
  polygon: Point[];
  roof_material: string;
};

export type AssessmentInput = RoofInput & {
  runoff_coefficient: number;
  household_size: number | null;
  daily_demand_litres: number | null;
  intended_usage: Usage | null;
  tank_floor_area_m2: number | null;
  tank_max_height_m: number | null;
  tariff_per_kl: number | null;
  purchased_share_pct: number | null;
};

export type TankOption = { capacity_litres: number; annual_supply_litres: number; demand_met_pct: number };

export type Assessment = {
  id: string;
  created_at: string;
  inputs: AssessmentInput;
  roof_material_label: string;
  roof_area_m2: number;
  rainfall: Rainfall;
  theoretical_litres: number;
  harvestable_litres: number;
  monthly_harvest_litres: number[];
  tank: { recommended: TankOption | null; options: TankOption[]; max_fitting_litres: number; explanation: string } | null;
  tank_missing_inputs: string[];
  annual_savings: number | null;
  savings_missing_inputs: string[];
  methodology: string[];
  assumptions: string[];
};

export type SolarInput = RoofInput & {
  usable_roof_pct: number;
  panel_efficiency_pct: number;
  performance_ratio: number;
  monthly_use_kwh: number | null;
  tariff_per_kwh: number | null;
  cost_per_kwp: number | null;
};

export type Sunlight = {
  source: string;
  start_year: number;
  end_year: number;
  years_excluded: number[];
  missing_days: number;
  monthly_kwh_m2: number[];
  annual_kwh_m2: number;
};

export type Solar = {
  id: string;
  created_at: string;
  inputs: SolarInput;
  roof_material_label: string;
  roof_area_m2: number;
  usable_area_m2: number;
  sunlight: Sunlight;
  max_capacity_kwp: number;
  max_annual_kwh: number;
  max_monthly_kwh: number[];
  suggested: { capacity_kwp: number; panel_area_m2: number; annual_kwh: number; used_kwh: number; use_covered_pct: number } | null;
  annual_savings: number | null;
  estimated_cost: number | null;
  payback_years: number | null;
  missing_inputs: string[];
  methodology: string[];
  assumptions: string[];
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

type ValidationItem = { loc?: (string | number)[]; msg?: string };

function errorMessage(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return (detail as ValidationItem[])
      .map((item) => {
        const field = item.loc?.slice(1).join(" ").replaceAll("_", " ");
        const text = item.msg?.replace(/^Value error, /, "") ?? "Invalid value";
        return field ? `${field}: ${text}` : text;
      })
      .join(" ");
  }
  return "The server could not be reached. Please try again.";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, init);
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new ApiError(errorMessage(null), 0);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(errorMessage(body?.detail), response.status);
  return body as T;
}

function post<T>(path: string, body: unknown, signal?: AbortSignal) {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

export const api = {
  materials: () => request<RoofMaterial[]>("/roof-materials"),
  roofArea: (polygon: Point[], signal?: AbortSignal) => post<{ area_m2: number }>("/roof-area", { polygon }, signal),
  rainfall: (p: Point) => request<Rainfall>(`/rainfall?latitude=${p.lat}&longitude=${p.lng}`),
  sunlight: (p: Point) => request<Sunlight>(`/sunlight?latitude=${p.lat}&longitude=${p.lng}`),
  create: (input: AssessmentInput) => post<Assessment>("/assessments", input),
  get: (id: string) => request<Assessment>(`/assessments/${encodeURIComponent(id)}`),
  reportUrl: (id: string) => `/api/assessments/${encodeURIComponent(id)}/report.pdf`,
  createSolar: (input: SolarInput) => post<Solar>("/solar-assessments", input),
  getSolar: (id: string) => request<Solar>(`/solar-assessments/${encodeURIComponent(id)}`),
  solarReportUrl: (id: string) => `/api/solar-assessments/${encodeURIComponent(id)}/report.pdf`,
};

export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function format(value: number, digits = 0): string {
  return value.toLocaleString("en-IN", { maximumFractionDigits: digits });
}
