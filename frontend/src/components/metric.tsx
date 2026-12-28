import { Card, CardContent } from "@/components/ui/card";

const TAGS = {
  measured: ["Measured on map", "bg-blue-50 text-blue-800"],
  external: ["External data", "bg-amber-50 text-amber-900"],
  estimate: ["Calculated estimate", "bg-secondary text-secondary-foreground"],
} as const;

export function Metric({ label, value, tag, note }: { label: string; value: string; tag: keyof typeof TAGS; note?: string }) {
  return (
    <Card className="shadow-sm">
      <CardContent className="space-y-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold">{value}</p>
        <span className={`inline-block rounded-full px-2 py-0.5 text-xs ${TAGS[tag][1]}`}>{TAGS[tag][0]}</span>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardContent>
    </Card>
  );
}
