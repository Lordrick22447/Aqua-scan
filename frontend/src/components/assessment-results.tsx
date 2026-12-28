"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Sun } from "lucide-react";
import { Metric } from "@/components/metric";
import { MonthlyChart } from "@/components/monthly-chart";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, format, message, type Assessment, type Solar } from "@/lib/api";

export function AssessmentResults({ id }: { id: string }) {
  const [data, setData] = useState<Assessment | null>(null);
  const [solar, setSolar] = useState<Solar | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get(id).then((a) => active && setData(a)).catch((e) => active && setError(message(e)));
    api.solar(id).then((s) => active && setSolar(s)).catch(() => active && setSolar(null));
    return () => { active = false; };
  }, [id]);

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">{error}</p>;
  if (!data) return <p className="text-muted-foreground">Loading results…</p>;

  const { inputs, rainfall, tank } = data;
  const pick = tank?.recommended;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{inputs.property_name}</h1>
          <p className="text-muted-foreground">{inputs.address}</p>
          <p className="text-sm text-muted-foreground">
            {inputs.latitude.toFixed(6)}, {inputs.longitude.toFixed(6)} · {new Date(data.created_at).toLocaleDateString("en-IN", { dateStyle: "long" })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/assessments/${id}/solar`} className={buttonVariants({ variant: "outline", size: "lg" })}><Sun aria-hidden /> Solar analysis</Link>
          <a href={api.reportUrl(id)} download className={buttonVariants({ size: "lg" })}><Download aria-hidden /> Download PDF report</a>
        </div>
      </div>

      <h2 className="text-lg font-semibold">Rainwater</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Metric label="Harvestable water per year" value={`${format(data.harvestable_litres)} L`} tag="estimate"
          note={`Of ${format(data.theoretical_litres)} L falling on the roof`} />
        <Metric label="Roof area" value={`${format(data.roof_area_m2, 1)} m²`} tag="measured"
          note={`${data.roof_material_label}, runoff coefficient ${inputs.runoff_coefficient}`} />
        <Metric label="Average annual rainfall" value={`${format(rainfall.annual_mm)} mm`} tag="external"
          note={`${rainfall.source}, ${rainfall.start_year} to ${rainfall.end_year}`} />
        <Metric label="Indicative tank size" tag="estimate"
          value={pick ? `${format(pick.capacity_litres)} L` : tank ? "No suitable size" : "Not calculated"}
          note={tank ? undefined : `Missing: ${data.tank_missing_inputs.join(", ")}`} />
        <Metric label="Water the tank could supply per year" tag="estimate"
          value={pick ? `${format(pick.annual_supply_litres)} L` : "Not calculated"}
          note={pick ? `About ${format(pick.demand_met_pct)}% of the demand you entered` : undefined} />
        <Metric label="Potential water savings per year" tag="estimate"
          value={data.annual_savings === null ? "Not calculated" : `₹${format(data.annual_savings)}`}
          note={data.annual_savings === null ? `Missing: ${data.savings_missing_inputs.join(", ")}` : `At ₹${inputs.tariff_per_kl} per 1,000 L, counting the ${inputs.purchased_share_pct}% you buy`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Solar</h2>
        {solar && <Link href={`/assessments/${id}/solar`} className="text-sm text-primary underline">Full solar analysis</Link>}
      </div>
      {solar === null && (
        <Card className="shadow-sm"><CardContent className="space-y-3">
          <p className="text-sm">No solar analysis has been made for this roof yet.</p>
          <Link href={`/assessments/${id}/solar`} className={buttonVariants({ variant: "outline", size: "lg" })}><Sun aria-hidden /> Add solar analysis</Link>
        </CardContent></Card>
      )}
      {solar && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Metric label="Electricity if the usable roof is filled" value={`${format(solar.max_annual_kwh)} kWh per year`} tag="estimate"
            note={`${format(solar.max_capacity_kwp, 1)} kWp on ${format(solar.usable_area_m2, 1)} m²`} />
          <Metric label="Suggested solar size for your use" value={solar.suggested ? `${format(solar.suggested.capacity_kwp, 1)} kWp` : "Not calculated"} tag="estimate"
            note={solar.suggested ? `Covers about ${format(solar.suggested.use_covered_pct)}% of your use` : "Missing: monthly electricity use"} />
          <Metric label="Potential electricity savings per year" value={solar.annual_savings === null ? "Not calculated" : `₹${format(solar.annual_savings)}`} tag="estimate"
            note={solar.payback_years === null ? undefined : `Simple payback of ${format(solar.payback_years, 1)} years`} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-sm"><CardContent>
          <MonthlyChart values={rainfall.monthly_mm} unit="mm" label="Average monthly rainfall (mm)" />
        </CardContent></Card>
        <Card className="shadow-sm"><CardContent>
          <MonthlyChart values={data.monthly_harvest_litres} unit="L" label="Estimated harvestable water (litres)" />
        </CardContent></Card>
      </div>

      {tank && (
        <Card className="shadow-sm">
          <CardHeader><CardTitle>How the tank size was chosen</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p>{tank.explanation}</p>
            {tank.options.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead><tr className="border-b"><th className="py-2 pr-4">Tank</th><th className="pr-4">Supply per year</th><th>Demand met</th></tr></thead>
                  <tbody>
                    {tank.options.map((o) => (
                      <tr key={o.capacity_litres} className={`border-b ${o.capacity_litres === pick?.capacity_litres ? "bg-secondary font-medium" : ""}`}>
                        <td className="py-2 pr-4">{format(o.capacity_litres)} L</td>
                        <td className="pr-4">{format(o.annual_supply_litres)} L</td>
                        <td>{format(o.demand_met_pct)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {([["Methodology", data.methodology], ["Assumptions and limitations", data.assumptions]] as const).map(([title, lines]) => (
          <Card key={title} className="shadow-sm">
            <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
            <CardContent><ul className="list-disc space-y-2 pl-5 text-sm">{lines.map((l) => <li key={l}>{l}</li>)}</ul></CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
