"use client";

import { useEffect, useRef, useState } from "react";
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type LineLayerSpecification,
  type StyleSpecification,
} from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import type { MapRoute } from "./geometry";

/** Free vector tiles with no API key; see the design of `add-route-view`. */
export const DEFAULT_MAP_STYLE =
  "https://tiles.openfreemap.org/styles/liberty";

const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || DEFAULT_MAP_STYLE;

/** The worker file the bundler emits for MapLibre. */
const WORKER_ASSET = new URL(
  "maplibre-gl/dist/maplibre-gl-worker.mjs",
  import.meta.url,
).href;

let workerReady: Promise<void> | undefined;

/**
 * MapLibre looks for its worker next to its own file, which the bundler
 * moves, and a module worker needs a JavaScript content type that the dev
 * server doesn't send for `.mjs`. So the emitted worker is fetched once and
 * given to MapLibre as a blob of the right type.
 */
function loadWorker(): Promise<void> {
  workerReady ??= fetch(WORKER_ASSET)
    .then((res) => {
      if (!res.ok) throw new Error(`worker: HTTP ${res.status}`);
      return res.text();
    })
    .then((source) => {
      const blob = new Blob([source], { type: "text/javascript" });
      setWorkerUrl(URL.createObjectURL(blob));
    })
    .catch((error: unknown) => {
      workerReady = undefined;
      throw error;
    });
  return workerReady;
}

/** A plain background, used when the tile style can't be loaded. */
const BLANK_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#e8eef0" },
    },
  ],
};

const SOURCE_ID = "routes";

/** Pixels each shown route's line is moved sideways, so shared ones show. */
const offsetOf = (index: number, count: number) =>
  count < 2 ? 0 : (index - (count - 1) / 2) * 3.5;

function featuresOf(routes: MapRoute[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: routes.flatMap((route, index) =>
      route.lines.map((line) => ({
        type: "Feature" as const,
        properties: {
          color: route.color,
          dashed: line.dashed,
          offset: offsetOf(index, routes.length),
        },
        geometry: { type: "LineString" as const, coordinates: line.coordinates },
      })),
    ),
  };
}

function addLayers(map: MapLibreMap, data: FeatureCollection) {
  if (map.getSource(SOURCE_ID)) return;
  map.addSource(SOURCE_ID, { type: "geojson", data });
  const paint: LineLayerSpecification["paint"] = {
    "line-color": ["get", "color"],
    "line-width": 3.5,
    "line-offset": ["get", "offset"],
  };
  map.addLayer({
    id: "routes-solid",
    type: "line",
    source: SOURCE_ID,
    filter: ["==", ["get", "dashed"], false],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { ...paint },
  });
  map.addLayer({
    id: "routes-dashed",
    type: "line",
    source: SOURCE_ID,
    filter: ["==", ["get", "dashed"], true],
    layout: { "line-join": "round" },
    paint: { ...paint, "line-dasharray": [1.5, 1.5] },
  });
}

function markerElement(color: string, number: number, title: string) {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = String(number);
  el.setAttribute("aria-label", title);
  el.dataset.cy = "route-marker";
  Object.assign(el.style, {
    width: "24px",
    height: "24px",
    borderRadius: "9999px",
    background: color,
    color: "#fff",
    border: "2px solid #fff",
    boxShadow: "0 1px 4px rgba(0,0,0,.35)",
    font: "600 12px/20px Inter, system-ui, sans-serif",
    textAlign: "center",
    cursor: "pointer",
    padding: "0",
  });
  return el;
}

/**
 * A MapLibre map of the shown routes: a coloured line per route (dashed
 * where no journey is saved) and numbered markers. Fits the shown routes
 * when they change. Falls back to a plain background when the tile style
 * fails to load, and to a message when the browser can't draw maps.
 */
export default function RouteMap({
  routes,
  unavailableLabel,
  padding = 64,
}: {
  routes: MapRoute[];
  unavailableLabel: string;
  /** Room to keep clear around the routes, e.g. for the list over the map. */
  padding?: number | { top: number; bottom: number; left: number; right: number };
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const dataRef = useRef<FeatureCollection>(featuresOf([]));
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  // Create the map once, after its worker is ready.
  useEffect(() => {
    let cancelled = false;
    let created: MapLibreMap | undefined;
    loadWorker()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        const map = new MapLibreMap({
          container: containerRef.current,
          style: STYLE_URL,
          center: [10, 48],
          zoom: 3,
          attributionControl: { compact: true },
        });
        created = map;
        mapRef.current = map;
        let styleReady = false;
        let fellBack = false;
        // Our layers go into every style, including the fallback.
        map.on("style.load", () => {
          styleReady = true;
          addLayers(map, dataRef.current);
        });
        map.on("error", () => {
          if (!styleReady && !fellBack) {
            fellBack = true;
            map.setStyle(BLANK_STYLE);
          }
        });
        setReady(true);
      })
      .catch(() => {
        // No worker or no WebGL: the list still works.
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      created?.remove();
      mapRef.current = null;
    };
  }, []);

  // Draw the shown routes.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const data = featuresOf(routes);
    dataRef.current = data;
    (map.getSource(SOURCE_ID) as GeoJSONSource | undefined)?.setData(data);

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = routes.flatMap((route, index) =>
      route.markers.map((m) => {
        const popup = new Popup({ offset: 14, closeButton: false }).setDOMContent(
          (() => {
            const box = document.createElement("div");
            const title = document.createElement("strong");
            title.textContent = m.title;
            box.append(title);
            for (const line of m.details) {
              const p = document.createElement("div");
              p.textContent = line;
              box.append(p);
            }
            return box;
          })(),
        );
        return new Marker({
          element: markerElement(route.color, m.number, m.title),
          offset: [offsetOf(index, routes.length) * 2, 0],
        })
          .setLngLat(m.at)
          .setPopup(popup)
          .addTo(map);
      }),
    );

    const points = routes.flatMap((route) => [
      ...route.markers.map((m) => m.at),
      ...route.lines.flatMap((line) => line.coordinates),
    ]);
    if (points.length > 0) {
      const bounds = points.reduce(
        (b, point) => b.extend(point),
        new LngLatBounds(points[0], points[0]),
      );
      try {
        map.fitBounds(bounds, { padding, maxZoom: 9, duration: 400 });
      } catch {
        // Padding larger than the map: keep the current view.
      }
    }
    // Padding changes only with the layout; refitting on it isn't needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes, ready]);

  if (failed) {
    return (
      <div
        className="text-muted-foreground flex h-full items-center justify-center p-8 text-center text-sm"
        data-cy="route-map-unavailable"
      >
        {unavailableLabel}
      </div>
    );
  }
  return <div ref={containerRef} className="h-full w-full" data-cy="route-map" />;
}
