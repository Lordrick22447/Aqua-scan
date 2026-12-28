import type { Metadata } from "next";
import { AssessmentWizard } from "@/components/assessment-wizard";

export const metadata: Metadata = { title: "New assessment | AQUA-SCAN" };

export default function NewAssessmentPage() {
  return <AssessmentWizard />;
}
