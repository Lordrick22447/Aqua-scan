import type { Metadata } from "next";
import { AssessmentHistory } from "@/components/assessment-history";

export const metadata: Metadata = { title: "History | AQUA-SCAN" };

export default function HistoryPage() {
  return <AssessmentHistory />;
}
