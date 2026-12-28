"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { Point } from "@/lib/api";

const KERALA: [number, number] = [10.35, 76.4];
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
// Beyond this level Esri has no imagery for parts of Kerala, so tiles are enlarged instead.
const NATIVE_ZOOM = 18;
const MAX_ZOOM = 21;
const ROOF_ZOOM = 20;

type Props = {
  mode: "location" | "roof";
  location: Point | null;
  points: Point[];
  onLocation: (point: Point) => void;
  onPoints: (points: Point[]) => void;
};

type MapState = { L: typeof Leaflet; map: Leaflet.Map; pin: Leaflet.LayerGroup; outline: Leaflet.LayerGroup };

function toPoint({ lat, lng }: Leaflet.LatLng): Point {
  return { lat, lng };
}

export function PropertyMap(props: Props) {
  const { mode, location, points } = props;
  const container = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const [state, setState] = useState<MapState | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let cancelled = false;
    let map: Leaflet.Map | undefined;
    // Leaflet needs the browser, so it is loaded after the page.
    import("leaflet")
      .then((module) => {
        if (cancelled || !container.current) return;
        const L = module.default ?? module;
        const start = latest.current.location;
        map = L.map(container.current, { maxZoom: MAX_ZOOM, doubleClickZoom: false })
          .setView(start ?? KERALA, start ? ROOF_ZOOM : 8);
        const options = { maxZoom: MAX_ZOOM, maxNativeZoom: NATIVE_ZOOM };
        L.tileLayer(`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, {
          ...options,
          attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics | Search &copy; "
            + '<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);
        L.tileLayer(`${ESRI}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}`, options).addTo(map);
        L.control.scale({ imperial: false }).addTo(map);
        map.on("click", (event: Leaflet.LeafletMouseEvent) => {
          const { mode, points, onLocation, onPoints } = latest.current;
          const point = toPoint(event.latlng.wrap());
          if (mode === "location") onLocation(point);
          else onPoints([...points, point]);
        });
        setState({ L, map, pin: L.layerGroup().addTo(map), outline: L.layerGroup().addTo(map) });
      })
      .catch(() => {
        if (!cancelled) setError("The map could not be loaded. Check your connection and reload the page.");
      });
    return () => {
      cancelled = true;
      map?.remove();
      setState(null);
    };
  }, []);

  useEffect(() => {
    if (!state || !location) return;
    const { map } = state;
    if (map.getZoom() < NATIVE_ZOOM || !map.getBounds().contains(location)) {
      map.setView(location, ROOF_ZOOM, { animate: false });
    }
  }, [state, location]);

  useEffect(() => {
    if (!state) return;
    const { L, pin } = state;
    pin.clearLayers();
    if (mode !== "location" || !location) return;
    const icon = L.divIcon({ className: "map-pin", iconSize: [22, 22] });
    L.marker(location, { icon, draggable: true, title: "Property location" })
      .on("dragend", (event) => latest.current.onLocation(toPoint(event.target.getLatLng())))
      .addTo(pin);
  }, [state, mode, location]);

  useEffect(() => {
    if (!state) return;
    const { L, outline } = state;
    outline.clearLayers();
    // Not interactive, so corners can also be placed inside the current outline.
    const shape = L.polygon(points, {
      color: "#ffffff", weight: 2, fillColor: "#22c55e", fillOpacity: 0.3, interactive: false,
    }).addTo(outline);
    if (mode !== "roof") return;

    const handle = (at: Leaflet.LatLngExpression, className: string, size: number, title: string,
      preview: (moved: Point) => Point[]) => {
      L.marker(at, { icon: L.divIcon({ className, iconSize: [size, size] }), draggable: true, title })
        .on("drag", (event) => shape.setLatLngs(preview(toPoint(event.target.getLatLng()))))
        .on("dragend", (event) => latest.current.onPoints(preview(toPoint(event.target.getLatLng()))))
        .addTo(outline);
    };
    points.forEach((point, i) => {
      handle(point, "map-corner", 16, `Corner ${i + 1}`, (moved) => points.map((p, j) => (j === i ? moved : p)));
      const next = points[(i + 1) % points.length];
      if (points.length < 3) return;
      const middle = { lat: (point.lat + next.lat) / 2, lng: (point.lng + next.lng) / 2 };
      handle(middle, "map-midpoint", 12, "Drag to add a corner",
        (moved) => [...points.slice(0, i + 1), moved, ...points.slice(i + 1)]);
    });
  }, [state, mode, points]);

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  return (
    <div ref={container} role="region" aria-label="Satellite map"
      className="isolate h-[55vh] min-h-80 w-full cursor-crosshair rounded-xl bg-muted" />
  );
}
