"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api, format } from "@/lib/api";
import { savedIds, type Kind } from "@/lib/history";

type Item = { id: string; href: string; name: string; address: string; summary: string; created: string };

const SECTIONS: { kind: Kind; title: string; start: string; load: (id: string) => Promise<Item> }[] = [
  {
    kind: "rainwater", title: "Rainwater", start: "/rainwater",
    load: (id) => api.get(id).then((a) => ({
      id, href: `/assessments/${id}`, name: a.inputs.property_name, address: a.inputs.address, created: a.created_at,
      summary: `${format(a.roof_area_m2, 1)} m² roof · ${format(a.harvestable_litres)} L per year`,
    })),
  },
  {
    kind: "solar", title: "Solar", start: "/solar",
    load: (id) => api.getSolar(id).then((s) => ({
      id, href: `/solar/${id}`, name: s.inputs.property_name, address: s.inputs.address, created: s.created_at,
      summary: `${format(s.roof_area_m2, 1)} m² roof · up to ${format(s.max_annual_kwh)} kWh per year`,
    })),
  },
];

export function AssessmentHistory() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Assessment history</h1>
        <p className="text-sm text-muted-foreground">
          Assessments made in this browser. Anyone with an assessment&apos;s link can open it.
        </p>
      </div>
      {SECTIONS.map((section) => <HistorySection key={section.kind} {...section} />)}
    </div>
  );
}

function HistorySection({ kind, title, start, load }: (typeof SECTIONS)[number]) {
  const [state, setState] = useState<{ items: Item[]; failed: number } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled(savedIds(kind).map(load)).then((results) => {
      if (!active) return;
      const items = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      setState({ items, failed: results.length - items.length });
    });
    return () => { active = false; };
  }, [kind, load]);

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {!state && <p className="text-muted-foreground">Loading…</p>}
      {state && state.failed > 0 && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{state.failed} assessment(s) could not be loaded.</p>
      )}
      {state && state.items.length === 0 && state.failed === 0 && (
        <Card><CardContent className="space-y-4">
          <p>No {title.toLowerCase()} assessments yet.</p>
          <Link href={start} className={buttonVariants({ size: "lg" })}>Start a {title.toLowerCase()} assessment</Link>
        </CardContent></Card>
      )}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {state?.items.map((a) => (
          <li key={a.id}>
            <Link href={a.href} className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Card className="shadow-sm hover:shadow-md"><CardContent className="space-y-1">
                <p className="font-medium">{a.name}</p>
                <p className="truncate text-sm text-muted-foreground">{a.address}</p>
                <p className="text-sm">{a.summary}</p>
                <p className="text-xs text-muted-foreground">{new Date(a.created).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p>
              </CardContent></Card>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
