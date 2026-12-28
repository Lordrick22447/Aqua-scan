const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
export const hasMapsKey = key !== "";

let loading: Promise<void> | null = null;

export function loadGoogleMaps(): Promise<void> {
  // Without a key Google serves a watermarked map, which is enough for local development only.
  if (!hasMapsKey && process.env.NODE_ENV === "production") {
    return Promise.reject(new Error("The map is not configured: a Google Maps API key is missing."));
  }
  loading ??= new Promise<void>((resolve, reject) => {
    const callbacks = window as unknown as Record<string, () => void>;
    callbacks.aquaScanMapsReady = () => resolve();
    const script = document.createElement("script");
    const params = new URLSearchParams({ v: "weekly", loading: "async", language: "en", callback: "aquaScanMapsReady" });
    if (hasMapsKey) params.set("key", key);
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Google Maps could not be loaded. Check your connection and reload the page."));
    };
    document.head.append(script);
  });
  return loading;
}
