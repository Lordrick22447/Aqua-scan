import type { Metadata } from "next";
import { AssessmentResults } from "@/components/assessment-results";

export const metadata: Metadata = { title: "Results | AQUA-SCAN", referrer: "no-referrer" };

export default async function AssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  return <AssessmentResults id={(await params).id} />;
}
