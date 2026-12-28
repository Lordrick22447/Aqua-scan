import type { Metadata } from "next";
import { AssessmentWizard } from "@/components/assessment-wizard";

export const metadata: Metadata = { title: "Solar assessment | AQUA-SCAN" };

export default function SolarPage() {
  return <AssessmentWizard key="solar" kind="solar" />;
}
