// Until accounts exist, this browser remembers the ids of its own assessments.
export type Kind = "rainwater" | "solar";
const KEYS: Record<Kind, string> = { rainwater: "aquascan.assessments", solar: "aquascan.solar" };

export function savedIds(kind: Kind): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEYS[kind]) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberId(kind: Kind, id: string) {
  try {
    localStorage.setItem(KEYS[kind], JSON.stringify([id, ...savedIds(kind).filter((other) => other !== id)].slice(0, 100)));
  } catch {
    // Storage can be blocked; the assessment itself is still saved.
  }
}
