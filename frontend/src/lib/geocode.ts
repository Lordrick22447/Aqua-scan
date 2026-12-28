import type { Point } from "@/lib/api";

// OpenStreetMap's public search service. Its usage policy allows light use only:
// at most one request per second, and no search-as-you-type.
const ENDPOINT = "https://nominatim.openstreetmap.org/search";

export async function findAddress(query: string): Promise<{ point: Point; address: string }> {
  const params = new URLSearchParams({
    q: query, format: "jsonv2", limit: "1", countrycodes: "in", "accept-language": "en",
  });
  let results: { lat: string; lon: string; display_name: string }[];
  try {
    const response = await fetch(`${ENDPOINT}?${params}`, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error();
    results = await response.json();
  } catch {
    throw new Error("Address search is unavailable right now. Click the property on the map instead.");
  }
  const match = results[0];
  if (!match) {
    throw new Error("That address was not found. Try just the street or town, then click the property on the map.");
  }
  return { point: { lat: Number(match.lat), lng: Number(match.lon) }, address: match.display_name.slice(0, 500) };
}
