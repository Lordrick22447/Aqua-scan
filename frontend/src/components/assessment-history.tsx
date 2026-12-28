"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { api, format, type Assessment } from "@/lib/api";
import { savedIds } from "@/lib/history";

export function AssessmentHistory() {
  const [state, setState] = useState<{ items: Assessment[]; failed: number } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled(savedIds().map((id) => api.get(id))).then((results) => {
      if (!active) return;
      const items = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      setState({ items, failed: results.length - items.length });
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Assessment history</h1>
        <p className="text-sm text-muted-foreground">
          Assessments made in this browser. Anyone with an assessment&apos;s link can open it.
        </p>
      </div>
      {!state && <p className="text-muted-foreground">Loading…</p>}
      {state && state.failed > 0 && (
        <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{state.failed} assessment(s) could not be loaded.</p>
      )}
      {state && state.items.length === 0 && state.failed === 0 && (
        <Card><CardContent className="space-y-4">
          <p>No assessments yet.</p>
          <Link href="/assessment/new" className={buttonVariants({ size: "lg" })}>Start an assessment</Link>
        </CardContent></Card>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {state?.items.map((a) => (
          <li key={a.id}>
            <Link href={`/assessments/${a.id}`} className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Card className="shadow-sm hover:shadow-md"><CardContent className="space-y-1">
                <p className="font-medium">{a.inputs.property_name}</p>
                <p className="truncate text-sm text-muted-foreground">{a.inputs.address}</p>
                <p className="text-sm">{format(a.roof_area_m2, 1)} m² roof · {format(a.harvestable_litres)} L per year</p>
                <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p>
              </CardContent></Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
