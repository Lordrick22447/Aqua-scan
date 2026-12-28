"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Metric } from "@/components/metric";
import { MonthlyChart } from "@/components/monthly-chart";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, format, message, type Solar } from "@/lib/api";

const [USE, TARIFF, COST] = ["monthly electricity use", "electricity tariff", "installed cost per kWp"];

export function SolarResults({ id }: { id: string }) {
  const [solar, setSolar] = useState<Solar | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.getSolar(id).then((s) => active && setSolar(s)).catch((e) => active && setError(message(e)));
    return () => { active = false; };
  }, [id]);

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">{error}</p>;
  if (!solar) return <p className="text-muted-foreground">Loading results…</p>;

  const { inputs, suggested: pick } = solar;
  const needs = (...names: string[]) => `Missing: ${names.filter((name) => solar.missing_inputs.includes(name)).join(", ")}`;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Solar assessment</p>
          <h1 className="text-2xl font-semibold">{inputs.property_name}</h1>
          <p className="text-muted-foreground">{inputs.address}</p>
          <p className="text-sm text-muted-foreground">
            {inputs.latitude.toFixed(6)}, {inputs.longitude.toFixed(6)} · {new Date(solar.created_at).toLocaleDateString("en-IN", { dateStyle: "long" })}
          </p>
        </div>
        <a href={api.solarReportUrl(id)} download className={buttonVariants({ size: "lg" })}><Download aria-hidden /> Download PDF report</a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Metric label="Electricity if the usable roof is filled" value={`${format(solar.max_annual_kwh)} kWh per year`} tag="estimate"
          note={`${format(solar.max_capacity_kwp, 1)} kWp on ${format(solar.usable_area_m2, 1)} m²`} />
        <Metric label="Average sunlight" value={`${format(solar.sunlight.annual_kwh_m2)} kWh/m² per year`} tag="external"
          note={`${solar.sunlight.source}, ${solar.sunlight.start_year} to ${solar.sunlight.end_year}`} />
        <Metric label="Roof area" value={`${format(solar.roof_area_m2, 1)} m²`} tag="measured"
          note={`${solar.roof_material_label}, ${solar.inputs.usable_roof_pct}% usable for panels`} />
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
    </div>
  );
}
