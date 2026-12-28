"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Field, optional } from "@/components/field";
import { Metric } from "@/components/metric";
import { MonthlyChart } from "@/components/monthly-chart";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, format, message, type Assessment, type Solar } from "@/lib/api";

// Typical starting values, shown to the user and editable.
const DEFAULTS = { usable: "60", efficiency: "20", ratio: "0.75", use: "", tariff: "", cost: "" };

export function SolarAnalysis({ id }: { id: string }) {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [solar, setSolar] = useState<Solar | null>(null);
  const [form, setForm] = useState(DEFAULTS);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (field: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((old) => ({ ...old, [field]: event.target.value }));

  useEffect(() => {
    let active = true;
    Promise.all([api.get(id), api.solar(id)])
      .then(([found, saved]) => {
        if (!active) return;
        setAssessment(found);
        setSolar(saved);
        if (saved) {
          const i = saved.inputs;
          setForm({
            usable: String(i.usable_roof_pct), efficiency: String(i.panel_efficiency_pct), ratio: String(i.performance_ratio),
            use: i.monthly_use_kwh?.toString() ?? "", tariff: i.tariff_per_kwh?.toString() ?? "", cost: i.cost_per_kwp?.toString() ?? "",
          });
        }
      })
      .catch((reason) => active && setError(message(reason)));
    return () => { active = false; };
  }, [id]);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      setSolar(await api.saveSolar(id, {
        usable_roof_pct: Number(form.usable), panel_efficiency_pct: Number(form.efficiency),
        performance_ratio: Number(form.ratio), monthly_use_kwh: optional(form.use),
        tariff_per_kwh: optional(form.tariff), cost_per_kwp: optional(form.cost),
      }));
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  const alert = error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if (!assessment) return alert || <p className="text-muted-foreground">Loading…</p>;
  const pick = solar?.suggested;
  const needs = (...inputs: string[]) =>
    `Missing: ${inputs.filter((name) => solar?.missing_inputs.includes(name)).join(", ")}`;
  const [USE, TARIFF, COST] = ["monthly electricity use", "electricity tariff", "installed cost per kWp"];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Solar analysis</h1>
          <p className="text-muted-foreground">{assessment.inputs.property_name} · {format(assessment.roof_area_m2, 1)} m² roof</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/assessments/${id}`} className={buttonVariants({ variant: "outline", size: "lg" })}>Rainwater results</Link>
          {solar && <a href={api.reportUrl(id)} download className={buttonVariants({ size: "lg" })}><Download aria-hidden /> Download PDF report</a>}
        </div>
      </div>

      {alert}

      <Card className="shadow-sm">
        <CardContent>
          <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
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
            <Button type="submit" size="lg" disabled={busy}>{busy ? "Calculating…" : solar ? "Update analysis" : "Analyse solar potential"}</Button>
          </form>
        </CardContent>
      </Card>

      {solar && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Metric label="Electricity if the usable roof is filled" value={`${format(solar.max_annual_kwh)} kWh per year`} tag="estimate"
              note={`${format(solar.max_capacity_kwp, 1)} kWp on ${format(solar.usable_area_m2, 1)} m²`} />
            <Metric label="Average sunlight" value={`${format(solar.sunlight.annual_kwh_m2)} kWh/m² per year`} tag="external"
              note={`${solar.sunlight.source}, ${solar.sunlight.start_year} to ${solar.sunlight.end_year}`} />
            <Metric label="Suggested size for your use" value={pick ? `${format(pick.capacity_kwp, 1)} kWp` : "Not calculated"} tag="estimate"
              note={pick ? `${format(pick.annual_kwh)} kWh per year on ${format(pick.panel_area_m2, 1)} m² of panels, covering ${format(pick.use_covered_pct)}% of your use` : needs(USE)} />
            <Metric label="Potential savings per year" value={solar.annual_savings === null ? "Not calculated" : `₹${format(solar.annual_savings)}`} tag="estimate"
              note={solar.annual_savings === null ? needs(USE, TARIFF) : `${format(pick?.used_kwh ?? 0)} kWh at ₹${solar.inputs.tariff_per_kwh}`} />
            <Metric label="Cost at your price" value={solar.estimated_cost === null ? "Not calculated" : `₹${format(solar.estimated_cost)}`} tag="estimate"
              note={solar.estimated_cost === null ? needs(USE, COST) : "Before any subsidy"} />
            <Metric label="Simple payback" value={solar.payback_years === null ? "Not calculated" : `${format(solar.payback_years, 1)} years`} tag="estimate"
              note={solar.payback_years === null ? needs(USE, TARIFF, COST) : "Cost divided by yearly savings"} />
          </div>
          <Card className="shadow-sm"><CardContent>
            <MonthlyChart values={solar.max_monthly_kwh} unit="kWh" label="Estimated output with the usable roof filled (kWh)" color="#d97706" />
          </CardContent></Card>
          <div className="grid gap-4 lg:grid-cols-2">
            {([["Methodology", solar.methodology], ["Assumptions and limitations", solar.assumptions]] as const).map(([title, lines]) => (
              <Card key={title} className="shadow-sm">
                <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
                <CardContent><ul className="list-disc space-y-2 pl-5 text-sm">{lines.map((l) => <li key={l}>{l}</li>)}</ul></CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
