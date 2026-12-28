import type { Metadata } from "next";
import { SolarAnalysis } from "@/components/solar-analysis";

export const metadata: Metadata = { title: "Solar analysis | AQUA-SCAN", referrer: "no-referrer" };

export default async function SolarPage({ params }: { params: Promise<{ id: string }> }) {
  return <SolarAnalysis id={(await params).id} />;
}
