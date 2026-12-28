// Until accounts exist, this browser remembers the ids of its own assessments.
const KEY = "aquascan.assessments";

export function savedIds(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function rememberId(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...savedIds().filter((other) => other !== id)].slice(0, 100)));
  } catch {
    // Storage can be blocked; the assessment itself is still saved.
  }
}
