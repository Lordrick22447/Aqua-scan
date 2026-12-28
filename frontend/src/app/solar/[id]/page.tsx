import type { Metadata } from "next";
import { SolarResults } from "@/components/solar-results";

export const metadata: Metadata = { title: "Solar results | AQUA-SCAN", referrer: "no-referrer" };

export default async function SolarResultsPage({ params }: { params: Promise<{ id: string }> }) {
  return <SolarResults id={(await params).id} />;
}
