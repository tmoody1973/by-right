"use client";
// The map: every lot as a dot, colored by the most housing its zone permits outright (or "rules not loaded").
import { Map as MapLibre, Marker, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import { CHANGED_COLOR, CLASS_COLOR, CONDITIONS_ONLY_COLOR, NOT_LOADED_COLOR, UNCHANGED_COLOR } from "@/lib/format";

export type Points = { classes: Record<string, 0 | 1 | 2 | 3>; rows: [string, number, number, string][] };
// What-if view: these lots are drawn in orange on top, and every other lot turns grey.
export type Changed = { taxkey: string; lon: number; lat: number }[];
export type Selected = { taxkey: string; lon: number; lat: number; label: string } | null;

const BASEMAP = "https://tiles.openfreemap.org/styles/positron"; // keyless
const MILWAUKEE: [number, number] = [-87.955, 43.06];

const BY_CLASS = ["match", ["get", "c"], 3, CLASS_COLOR[3], 2, CLASS_COLOR[2], 1, CLASS_COLOR[1], 0, CONDITIONS_ONLY_COLOR, NOT_LOADED_COLOR];

export default function MapView({ points, selected, onPick, changed, changedColor = CHANGED_COLOR }: { points: Points | null; selected: Selected; onPick: (taxkey: string) => void; changed?: Changed; changedColor?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const marker = useRef<Marker | null>(null);
  const pick = useRef(onPick);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!box.current) return;
    // The library draws on a background script. The bundler does not publish that file, so the build
    // copies it into public/ (see "map-worker" in package.json) and the map is told where it is.
    setWorkerUrl("/maplibre-gl-worker.mjs");
    const m = new MapLibre({ container: box.current, style: BASEMAP, center: MILWAUKEE, zoom: 11, minZoom: 9, attributionControl: { compact: true } });
    map.current = m;
    m.on("load", () => {
      m.addSource("lots", { type: "geojson", data: { type: "FeatureCollection", features: [] }, maxzoom: 12, buffer: 16, tolerance: 0 });
      // maxzoom 12: the dots are prepared once at that detail and reused when zoomed in (positions within
      // about 2 m). Measured: dots drawable in 2.4 to 3.8 s instead of 2.7 to 12.7 s on a busy machine.
      m.addLayer({
        id: "lots", type: "circle", source: "lots",
        paint: {
          "circle-color": BY_CLASS as never,
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 1.2, 13, 2.5, 16, 6, 18, 10],
          "circle-opacity": 0.85,
        },
      });
      m.addSource("changed", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({
        id: "changed", type: "circle", source: "changed",
        paint: { "circle-color": CHANGED_COLOR, "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 2.2, 13, 4, 16, 8, 18, 12], "circle-stroke-color": "#fff", "circle-stroke-width": 0.5 },
      });
      m.on("click", "changed", (e) => {
        const k = e.features?.[0]?.properties?.k;
        if (k) pick.current(String(k));
      });
      m.on("click", "lots", (e) => {
        const k = e.features?.[0]?.properties?.k;
        if (k) pick.current(String(k));
      });
      m.on("mouseenter", "lots", () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", "lots", () => (m.getCanvas().style.cursor = ""));
      setReady(true);
    });
    return () => m.remove();
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !points || !ready) return;
    (m.getSource("lots") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: points.rows.map(([k, x, y, d]) => ({ type: "Feature", properties: { k, c: points.classes[d] ?? -1 }, geometry: { type: "Point", coordinates: [x, y] } })),
    });
    // Recorded for the performance check: time from page start until the dots can be drawn.
    const seen = (e: { sourceId?: string; isSourceLoaded?: boolean }) => {
      if (e.sourceId !== "lots" || !e.isSourceLoaded) return;
      document.documentElement.dataset.dotsMs = String(Math.round(performance.now()));
      m.off("sourcedata", seen);
    };
    m.on("sourcedata", seen);
  }, [points, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || changed === undefined) return;
    m.setPaintProperty("lots", "circle-color", UNCHANGED_COLOR);
    m.setPaintProperty("changed", "circle-color", changedColor);
    (m.getSource("changed") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: changed.map((c) => ({ type: "Feature", properties: { k: c.taxkey }, geometry: { type: "Point", coordinates: [c.lon, c.lat] } })),
    });
    if (changed.length === 0) return;
    const [xs, ys] = [changed.map((c) => c.lon), changed.map((c) => c.lat)];
    m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 60, maxZoom: 15, duration: 600 });
  }, [changed, changedColor, ready]);

  useEffect(() => {
    const m = map.current;
    marker.current?.remove();
    marker.current = null;
    if (!m || !selected) return;
    const el = document.createElement("div");
    el.className = "flex items-center gap-2";
    const dot = document.createElement("span");
    dot.className = "block h-[22px] w-[22px] rounded-full border-[3px] border-ink bg-allow";
    const label = document.createElement("span");
    label.className = "rounded-md bg-ink px-2.5 py-1.5 text-[13px] text-white whitespace-nowrap";
    label.textContent = selected.label;
    el.append(dot, label);
    marker.current = new Marker({ element: el, anchor: "left", offset: [-11, 0] }).setLngLat([selected.lon, selected.lat]).addTo(m);
    m.flyTo({ center: [selected.lon, selected.lat], zoom: Math.max(m.getZoom(), 16) });
  }, [selected]);

  // The library's stylesheet sets its own positioning on the map element, so the sizing lives on a wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={box} className="h-full w-full" />
    </div>
  );
}
