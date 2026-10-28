import { useEffect, useRef } from 'react';
import { AttributionControl, LngLatBounds, Map, NavigationControl, type GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Geometry } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';

type Data = {
  segments: Array<{ geometry: [number, number][]; rqi: number }>;
  events: Array<{ lat: number; lon: number; type: string; severity: number }>;
  contracts: Array<{ geometry: Geometry; roadName: string }>;
  replayPath?: [number, number, number][];
};
const empty: FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Cap points used for fitBounds so large journeys cannot freeze the main thread. */
const FIT_BOUNDS_MAX_POINTS = 2_500;

function hideBasemapBorders(map: Map): void {
  const style = map.getStyle();
  for (const layer of style?.layers ?? []) {
    if (/^boundary_|^admin_|^border_/i.test(layer.id) || /boundary|disputed|admin.?country/i.test(layer.id)) {
      if (map.getLayer(layer.id)) map.setLayoutProperty(layer.id, 'visibility', 'none');
    }
  }
}

function sampleCoordinates(coordinates: [number, number][]): [number, number][] {
  if (coordinates.length <= FIT_BOUNDS_MAX_POINTS) return coordinates;
  const step = Math.ceil(coordinates.length / FIT_BOUNDS_MAX_POINTS);
  const sampled: [number, number][] = [];
  for (let index = 0; index < coordinates.length; index += step) {
    sampled.push(coordinates[index]!);
  }
  const last = coordinates[coordinates.length - 1]!;
  if (sampled[sampled.length - 1] !== last) sampled.push(last);
  return sampled;
}

function applyData(map: Map, data: Data): void {
  const segments = data.segments.filter((segment) => segment.geometry.length >= 2).map((segment) => ({
    type: 'Feature' as const,
    properties: { rqi: segment.rqi },
    geometry: { type: 'LineString' as const, coordinates: segment.geometry.map(([lat, lon]) => [lon, lat] as [number, number]) },
  }));
  const replay = (data.replayPath ?? []).map(([lat, lon]) => [lon, lat] as [number, number]);
  (map.getSource('segments') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: segments });
  (map.getSource('events') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: data.events.map((event) => ({ type: 'Feature', properties: event, geometry: { type: 'Point', coordinates: [event.lon, event.lat] } })) });
  (map.getSource('contracts') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: data.contracts.map((contract) => ({ type: 'Feature', properties: { roadName: contract.roadName }, geometry: contract.geometry })) });
  (map.getSource('replay') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: replay.length >= 2 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: replay } }] : [] });

  const fromSegments = segments.flatMap((feature) => feature.geometry.coordinates);
  const fromEvents = data.events.map((event) => [event.lon, event.lat] as [number, number]);
  const visible = sampleCoordinates(
    replay.length >= 2 ? replay : fromSegments.length >= 2 ? fromSegments : fromEvents,
  );
  if (visible.length >= 2) {
    const bounds = new LngLatBounds(visible[0], visible[0]);
    for (const coordinate of visible) bounds.extend(coordinate);
    map.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 650 });
  }
}

export default function AnalyticsMap({ data }: { data: Data | null }) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const dataRef = useRef<Data | null>(data);
  dataRef.current = data;

  useEffect(() => {
    if (!elementRef.current) return;
    const map = new Map({
      container: elementRef.current,
      center: [79.5, 22.3],
      zoom: 4,
      style: 'https://tiles.openfreemap.org/styles/dark',
    });
    mapRef.current = map;
    map.addControl(new NavigationControl(), 'top-right');
    map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    map.on('load', () => {
      hideBasemapBorders(map);
      map.addSource('segments', { type: 'geojson', data: empty });
      map.addSource('events', { type: 'geojson', data: empty });
      map.addSource('contracts', { type: 'geojson', data: empty });
      map.addSource('replay', { type: 'geojson', data: empty });
      map.addLayer({ id: 'segments', type: 'line', source: 'segments', paint: { 'line-color': ['interpolate', ['linear'], ['get', 'rqi'], 0, '#dc2626', 50, '#f59e0b', 100, '#16a34a'], 'line-width': 5 } });
      map.addLayer({ id: 'contracts', type: 'line', source: 'contracts', paint: { 'line-color': '#2563eb', 'line-width': 5, 'line-dasharray': [2, 1] } });
      map.addLayer({ id: 'replay', type: 'line', source: 'replay', paint: { 'line-color': '#a855f7', 'line-width': 7 } });
      map.addLayer({ id: 'events', type: 'circle', source: 'events', paint: { 'circle-color': '#dc2626', 'circle-radius': ['interpolate', ['linear'], ['get', 'severity'], 0, 3, 1, 9], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } });
      if (dataRef.current) applyData(map, dataRef.current);
    });
    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map?.isStyleLoaded() && data) applyData(map, data);
  }, [data]);

  return <div ref={elementRef} aria-label="Road coverage map" className="mt-6 h-[30rem] overflow-hidden rounded-2xl border border-line" />;
}
