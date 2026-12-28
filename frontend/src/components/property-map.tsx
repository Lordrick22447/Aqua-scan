"use client";

import { useEffect, useRef, useState } from "react";
import type { Point } from "@/lib/api";
import { hasMapsKey, loadGoogleMaps } from "@/lib/google-maps";

const KERALA = { lat: 10.35, lng: 76.4 };

type Props = {
  mode: "location" | "roof";
  location: Point | null;
  points: Point[];
  onLocation: (point: Point) => void;
  onPoints: (points: Point[]) => void;
};

function same(a: Point[], b: Point[]) {
  return a.length === b.length && a.every((p, i) => p.lat === b[i].lat && p.lng === b[i].lng);
}

export function PropertyMap(props: Props) {
  const { mode, location, points } = props;
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const objects = useRef<{ map: google.maps.Map; marker: google.maps.Marker; polygon: google.maps.Polygon; path: google.maps.MVCArray<google.maps.LatLng> } | null>(null);
  const syncing = useRef(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let cancelled = false;
    const listeners: google.maps.MapsEventListener[] = [];
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
      if (hasMapsKey) setError("Google rejected the Maps API key. Check its restrictions, enabled APIs and billing.");
    };
    loadGoogleMaps()
      .then(() => {
        if (cancelled || !container.current) return;
        const start = latest.current.location;
        const map = new google.maps.Map(container.current, {
          center: start ?? KERALA,
          zoom: start ? 20 : 8,
          mapTypeId: "hybrid",
          tilt: 0,
          rotateControl: false,
          streetViewControl: false,
          gestureHandling: "greedy",
        });
        const marker = new google.maps.Marker({ map: null, draggable: true, title: "Property location" });
        const path = new google.maps.MVCArray<google.maps.LatLng>();
        const polygon = new google.maps.Polygon({
          map,
          // Not clickable, so corners can also be placed inside the current outline.
          clickable: false,
          fillColor: "#22c55e",
          fillOpacity: 0.3,
          strokeColor: "#ffffff",
          strokeWeight: 2,
        });
        polygon.setPath(path);
        const emit = () => {
          if (syncing.current) return;
          const next = path.getArray().map((p) => ({ lat: p.lat(), lng: p.lng() }));
          if (!same(next, latest.current.points)) latest.current.onPoints(next);
        };
        listeners.push(
          map.addListener("click", (event: google.maps.MapMouseEvent) => {
            if (!event.latLng) return;
            if (latest.current.mode === "location") latest.current.onLocation(event.latLng.toJSON());
            else path.push(event.latLng);
          }),
          marker.addListener("dragend", () => {
            const position = marker.getPosition();
            if (position) latest.current.onLocation(position.toJSON());
          }),
          path.addListener("insert_at", emit),
          path.addListener("set_at", emit),
        );
        objects.current = { map, marker, polygon, path };
        setReady(true);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
      listeners.forEach((listener) => listener.remove());
      objects.current = null;
    };
  }, []);

  useEffect(() => {
    const current = objects.current;
    if (!ready || !current || !location) return;
    current.marker.setPosition(location);
    if (!current.map.getBounds()?.contains(location) || (current.map.getZoom() ?? 0) < 18) {
      current.map.setCenter(location);
      current.map.setZoom(20);
    }
  }, [ready, location]);

  useEffect(() => {
    const current = objects.current;
    if (!ready || !current) return;
    current.marker.setMap(mode === "location" && location ? current.map : null);
    current.polygon.setEditable(mode === "roof");
    current.map.setOptions({ draggableCursor: "crosshair" });
  }, [ready, mode, location]);

  useEffect(() => {
    const path = objects.current?.path;
    if (!ready || !path) return;
    const shown = path.getArray().map((p) => ({ lat: p.lat(), lng: p.lng() }));
    if (same(shown, points)) return;
    // Only removals and resets start in React; edits on the map are already shown.
    syncing.current = true;
    path.clear();
    points.forEach((p) => path.push(new google.maps.LatLng(p)));
    syncing.current = false;
  }, [ready, points]);

  return (
    <div>
      {!hasMapsKey && !error && (
        <p className="mb-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Development map: no Google Maps API key is set, so imagery is watermarked and address search is unavailable.
        </p>
      )}
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>
      ) : (
        <div ref={container} aria-label="Satellite map" className="h-[55vh] min-h-80 w-full rounded-xl bg-muted" />
      )}
    </div>
  );
}
