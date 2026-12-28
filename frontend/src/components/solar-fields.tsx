import { Field, optional } from "@/components/field";
import type { RoofInput, SolarInput } from "@/lib/api";

// Typical starting values, shown to the user and editable.
export const SOLAR_DEFAULTS = { usable: "60", efficiency: "20", ratio: "0.75", use: "", tariff: "", cost: "" };
export type SolarForm = typeof SOLAR_DEFAULTS;

export function solarInput(form: SolarForm): Omit<SolarInput, keyof RoofInput> {
  return {
    usable_roof_pct: Number(form.usable), panel_efficiency_pct: Number(form.efficiency),
    performance_ratio: Number(form.ratio), monthly_use_kwh: optional(form.use),
    tariff_per_kwh: optional(form.tariff), cost_per_kwp: optional(form.cost),
  };
}

export function SolarFields({ form, onChange }: { form: SolarForm; onChange: (form: SolarForm) => void }) {
  const set = (field: keyof SolarForm) => (event: { target: { value: string } }) =>
    onChange({ ...form, [field]: event.target.value });
  return (
    <>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-medium">Panels</legend>
        <Field id="usable" label="Usable share of the roof (%)" type="number" min="1" max="100" step="any" required
          hint="Leave out shaded parts, water tanks and walkways." value={form.usable} onChange={set("usable")} />
        <Field id="efficiency" label="Panel efficiency (%)" type="number" min="5" max="30" step="any" required
          hint="Typical value filled in. See the panel's data sheet." value={form.efficiency} onChange={set("efficiency")} />
        <Field id="ratio" label="Performance ratio" type="number" min="0.3" max="1" step="0.01" required
          hint="Allows for heat, dust and wiring losses. Typical value filled in." value={form.ratio} onChange={set("ratio")} />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 font-medium">Your electricity (optional)</legend>
        <Field id="use" label="Monthly use (kWh, or units)" type="number" min="1" max="1000000" step="any"
          hint="Needed for a suggested size. Bills covering two months: halve the units." value={form.use} onChange={set("use")} />
        <Field id="tariff" label="Tariff (₹ per kWh)" type="number" min="0.01" max="1000" step="any"
          hint="From your electricity bill." value={form.tariff} onChange={set("tariff")} />
        <Field id="cost" label="Installed cost (₹ per kWp)" type="number" min="1" max="10000000" step="any"
          hint="From an installer's quote." value={form.cost} onChange={set("cost")} />
      </fieldset>
    </>
  );
}
