"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { MonthlyChart } from "@/components/monthly-chart";
import { PropertyMap } from "@/components/property-map";
import { SOLAR_DEFAULTS, SolarFields, solarInput } from "@/components/solar-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, optional } from "@/components/field";
import { Label } from "@/components/ui/label";
import { api, format, message, type Point, type Rainfall, type RoofMaterial, type Sunlight, type Usage } from "@/lib/api";
import { findAddress } from "@/lib/geocode";
import { rememberId } from "@/lib/history";

const STEPS = ["Location", "Roof", "Rainfall", "Solar", "Details"];

const USAGES: { id: Usage; label: string; perPerson?: number }[] = [
  { id: "toilet_flushing", label: "Toilet flushing", perPerson: 45 },
  { id: "garden", label: "Garden" },
  { id: "cleaning_laundry", label: "Cleaning and laundry" },
  { id: "all_household", label: "All household use", perPerson: 135 },
];

const SELECT = "h-9 w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

export function AssessmentWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [query, setQuery] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<Point | null>(null);
  const [coordinates, setCoordinates] = useState({ lat: "", lng: "" });

  const [points, setPoints] = useState<Point[]>([]);
  const [area, setArea] = useState<{ points: Point[]; m2?: number; error?: string } | null>(null);
  const [rainfall, setRainfall] = useState<{ location: Point; data: Rainfall } | null>(null);

  const [sunlight, setSunlight] = useState<{ location: Point; data: Sunlight } | null>(null);
  const [solarForm, setSolarForm] = useState(SOLAR_DEFAULTS);
  const [withSolar, setWithSolar] = useState(false);

  const [materials, setMaterials] = useState<RoofMaterial[]>([]);
  const [form, setForm] = useState({
    name: "My property", material: "", coefficient: "", household: "", usage: "", demand: "",
    floor: "", height: "", tariff: "", share: "",
  });
  const set = (field: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm((old) => ({ ...old, [field]: event.target.value }));

  // An area only counts if it belongs to the outline currently on the map.
  const measured = area?.points === points ? area : null;

  function moveTo(point: Point) {
    setLocation(point);
    setCoordinates({ lat: point.lat.toFixed(6), lng: point.lng.toFixed(6) });
    setPoints([]);
    setRainfall(null);
    setSunlight(null);
    setError("");
  }

  useEffect(() => {
    if (points.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api.roofArea(points, controller.signal)
        .then((result) => setArea({ points, m2: result.area_m2 }))
        .catch((reason) => {
          if (!controller.signal.aborted) setArea({ points, error: message(reason) });
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [points]);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  const search = () => run(async () => {
    const found = await findAddress(query.trim());
    moveTo(found.point);
    setAddress(found.address);
  });

  function applyCoordinates() {
    const lat = optional(coordinates.lat);
    const lng = optional(coordinates.lng);
    if (lat === null || lng === null || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
      setError("Enter a latitude from -90 to 90 and a longitude from -180 to 180.");
      return;
    }
    moveTo({ lat, lng });
  }

  const toRainfall = () => run(async () => {
    if (!location) return;
    if (rainfall?.location !== location) setRainfall({ location, data: await api.rainfall(location) });
    setStep(2);
  });

  const toSolar = () => run(async () => {
    if (!location) return;
    if (sunlight?.location !== location) setSunlight({ location, data: await api.sunlight(location) });
    setStep(3);
  });

  const toDetails = (solar: boolean) => run(async () => {
    setWithSolar(solar);
    if (materials.length === 0) setMaterials(await api.materials());
    setStep(4);
  });

  const submit = () => run(async () => {
    if (!location) return;
    const result = await api.create({
      property_name: form.name, address, latitude: location.lat, longitude: location.lng, polygon: points,
      roof_material: form.material, runoff_coefficient: Number(form.coefficient),
      household_size: optional(form.household), daily_demand_litres: optional(form.demand),
      intended_usage: (form.usage || null) as Usage | null,
      tank_floor_area_m2: optional(form.floor), tank_max_height_m: optional(form.height),
      tariff_per_kl: optional(form.tariff), purchased_share_pct: optional(form.share),
    });
    rememberId(result.id);
    // The assessment is already saved, so a solar failure must not block it:
    // the results page then offers the solar analysis again.
    if (withSolar) await api.saveSolar(result.id, solarInput(solarForm)).catch(() => undefined);
    router.push(`/assessments/${result.id}`);
  });

  const usage = USAGES.find((u) => u.id === form.usage);
  const suggested = usage?.perPerson && Number(form.household) > 0 ? usage.perPerson * Number(form.household) : null;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">New assessment</h1>
        <ol className="flex flex-wrap gap-2 text-sm">
          {STEPS.map((name, i) => (
            <li key={name} aria-current={i === step ? "step" : undefined}
              className={`rounded-full px-3 py-1 ${i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground"}`}>
              {i + 1}. {name}
            </li>
          ))}
        </ol>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {step < 2 && (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <PropertyMap mode={step === 0 ? "location" : "roof"} location={location} points={points}
            onLocation={moveTo} onPoints={setPoints} />
          <Card className="self-start shadow-sm">
            <CardContent className="space-y-4">
              {step === 0 ? (
                <>
                  <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
                    <Field id="search" label="Search for an address" value={query}
                      onChange={(e) => setQuery(e.target.value)} />
                    <Button type="submit" variant="outline" size="lg" disabled={busy || !query.trim()}>{busy ? "Searching…" : "Search"}</Button>
                  </form>
                  <p className="text-sm text-muted-foreground">Search finds the area; click the map to mark your exact roof. You can also enter coordinates.</p>
                  <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); applyCoordinates(); }}>
                    <div className="grid grid-cols-2 gap-2">
                      <Field id="lat" label="Latitude" inputMode="decimal" value={coordinates.lat}
                        onChange={(e) => setCoordinates((c) => ({ ...c, lat: e.target.value }))} />
                      <Field id="lng" label="Longitude" inputMode="decimal" value={coordinates.lng}
                        onChange={(e) => setCoordinates((c) => ({ ...c, lng: e.target.value }))} />
                    </div>
                    <Button type="submit" variant="outline" size="lg">Go to coordinates</Button>
                  </form>
                  <Field id="address" label="Address for the report" value={address} maxLength={500}
                    onChange={(e) => setAddress(e.target.value)} />
                  <Button size="lg" className="w-full" disabled={!location || !address.trim()} onClick={() => { setError(""); setStep(1); }}>
                    Continue to roof
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Click each roof corner in order. Drag a corner to adjust it, or drag a midpoint to add one.
                  </p>
                  <div aria-live="polite">
                    <p className="text-sm text-muted-foreground">Roof area</p>
                    <p className="text-3xl font-semibold">
                      {points.length >= 3 && measured?.m2 !== undefined ? `${format(measured.m2, 1)} m²` : "–"}
                    </p>
                    {points.length < 3 && <p className="text-sm">{3 - points.length} more corner(s) needed</p>}
                    {points.length >= 3 && measured?.error && <p className="text-sm text-red-700">{measured.error}</p>}
                  </div>
                  {points.length > 0 && (
                    <ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
                      {points.map((p, i) => (
                        <li key={i} className="flex items-center justify-between rounded-md bg-muted px-2 py-1">
                          <span>Corner {i + 1}</span>
                          <Button variant="ghost" size="icon-sm" aria-label={`Remove corner ${i + 1}`}
                            onClick={() => setPoints(points.filter((_, other) => other !== i))}><X /></Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Button variant="outline" size="lg" disabled={points.length === 0} onClick={() => setPoints([])}>Reset outline</Button>
                  <div className="flex gap-2">
                    <Button variant="outline" size="lg" onClick={() => setStep(0)}>Back</Button>
                    <Button size="lg" className="flex-1" disabled={busy || points.length < 3 || measured?.m2 === undefined} onClick={toRainfall}>
                      {busy ? "Loading rainfall…" : "Continue to rainfall"}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {step === 2 && rainfall && (
        <Card className="shadow-sm">
          <CardContent className="space-y-5">
            <div>
              <p className="text-sm text-muted-foreground">
                Average annual rainfall, {rainfall.data.start_year} to {rainfall.data.end_year}
              </p>
              <p className="text-3xl font-semibold">{format(rainfall.data.annual_mm)} mm</p>
            </div>
            <MonthlyChart values={rainfall.data.monthly_mm} unit="mm" label="Average monthly rainfall (mm)" />
            <p className="text-sm text-muted-foreground">
              Source: {rainfall.data.source}. Historical data for the surrounding area, not a forecast.
              {rainfall.data.missing_days > 0 && ` ${rainfall.data.missing_days} day(s) had no data and count as zero.`}
              {rainfall.data.years_excluded.length > 0 && ` Years left out for missing data: ${rainfall.data.years_excluded.join(", ")}.`}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="lg" onClick={() => setStep(1)}>Back</Button>
              <Button size="lg" disabled={busy} onClick={toSolar}>{busy ? "Loading sunlight…" : "Continue to solar"}</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 3 && sunlight && (
        <Card className="shadow-sm">
          <CardContent>
            <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void toDetails(true); }}>
              <div>
                <p className="text-sm text-muted-foreground">
                  Average yearly sunlight, {sunlight.data.start_year} to {sunlight.data.end_year}
                </p>
                <p className="text-3xl font-semibold">{format(sunlight.data.annual_kwh_m2)} kWh/m²</p>
              </div>
              <MonthlyChart values={sunlight.data.monthly_kwh_m2} unit="kWh/m²" label="Average monthly sunlight (kWh/m²)" color="#d97706" />
              <p className="text-sm text-muted-foreground">
                Source: {sunlight.data.source}. Historical data for the surrounding area, not a forecast.
                {sunlight.data.missing_days > 0 && ` ${sunlight.data.missing_days} day(s) had no data and count as zero.`}
                {sunlight.data.years_excluded.length > 0 && ` Years left out for missing data: ${sunlight.data.years_excluded.join(", ")}.`}
              </p>
              <SolarFields form={solarForm} onChange={setSolarForm} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="lg" onClick={() => setStep(2)}>Back</Button>
                <Button type="submit" size="lg" disabled={busy}>Continue to details</Button>
                <Button type="button" variant="ghost" size="lg" disabled={busy} onClick={() => toDetails(false)}>Skip solar</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {step === 4 && (
        <Card className="shadow-sm">
          <CardContent>
            <form className="space-y-8" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
              <fieldset className="grid gap-4 sm:grid-cols-3">
                <legend className="mb-3 font-medium">Property and roof</legend>
                <Field id="name" label="Property name" required maxLength={200} value={form.name} onChange={set("name")} />
                <div className="space-y-1.5">
                  <Label htmlFor="material">Roof material</Label>
                  <select id="material" required className={SELECT} value={form.material}
                    onChange={(e) => {
                      const material = materials.find((m) => m.id === e.target.value);
                      setForm((old) => ({ ...old, material: e.target.value, coefficient: material?.runoff_coefficient?.toString() ?? "" }));
                    }}>
                    <option value="">Select…</option>
                    {materials.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                </div>
                <Field id="coefficient" label="Runoff coefficient" type="number" min="0.01" max="1" step="0.01" required
                  hint="Share of rain that runs off. Typical value filled in; change it if you know better."
                  value={form.coefficient} onChange={set("coefficient")} />
              </fieldset>
              <fieldset className="grid gap-4 sm:grid-cols-3">
                <legend className="mb-1 font-medium">Tank recommendation (optional)</legend>
                <p className="text-sm text-muted-foreground sm:col-span-3">Fill in all of these to get a tank size.</p>
                <Field id="household" label="People in the household" type="number" min="1" max="1000" step="1" value={form.household} onChange={set("household")} />
                <div className="space-y-1.5">
                  <Label htmlFor="usage">What will the water be used for?</Label>
                  <select id="usage" className={SELECT} value={form.usage} onChange={set("usage")}>
                    <option value="">Select…</option>
                    {USAGES.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Field id="demand" label="Water needed for this (litres per day)" type="number" min="1" max="1000000" step="any" value={form.demand} onChange={set("demand")} />
                  {suggested && (
                    <button type="button" className="text-left text-xs text-primary underline"
                      onClick={() => setForm((old) => ({ ...old, demand: String(suggested) }))}>
                      Use {format(suggested)} L ({usage?.perPerson} L per person, a common Indian planning figure)
                    </button>
                  )}
                </div>
                <Field id="floor" label="Floor space for a tank (m²)" type="number" min="0.1" max="10000" step="any" value={form.floor} onChange={set("floor")} />
                <Field id="height" label="Maximum tank height (m)" type="number" min="0.1" max="20" step="any" value={form.height} onChange={set("height")} />
              </fieldset>
              <fieldset className="grid gap-4 sm:grid-cols-3">
                <legend className="mb-1 font-medium">Savings (optional)</legend>
                <p className="text-sm text-muted-foreground sm:col-span-3">Also needs the tank details above.</p>
                <Field id="tariff" label="Water tariff (₹ per 1,000 litres)" type="number" min="0" max="100000" step="any" hint="From your water bill." value={form.tariff} onChange={set("tariff")} />
                <Field id="share" label="Share of this water you buy today (%)" type="number" min="0" max="100" step="any" hint="Leave out free sources such as your own well." value={form.share} onChange={set("share")} />
              </fieldset>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="lg" onClick={() => setStep(3)}>Back</Button>
                <Button type="submit" size="lg" disabled={busy}>{busy ? "Calculating…" : "Calculate results"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
