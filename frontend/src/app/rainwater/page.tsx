import type { Metadata } from "next";
import { AssessmentWizard } from "@/components/assessment-wizard";

export const metadata: Metadata = { title: "Rainwater assessment | AQUA-SCAN" };

export default function RainwaterPage() {
  return <AssessmentWizard key="rainwater" kind="rainwater" />;
}
