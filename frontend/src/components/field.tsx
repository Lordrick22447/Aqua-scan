import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Props = { id: string; label: string; hint?: string } & React.ComponentProps<typeof Input>;

export function Field({ id, label, hint, ...input }: Props) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="h-9" aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function optional(text: string): number | null {
  return text.trim() === "" ? null : Number(text);
}
