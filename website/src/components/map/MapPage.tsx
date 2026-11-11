import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AttributionControl, Map as MlMap, NavigationControl, Popup, setWorkerUrl } from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSource, MapLayerMouseEvent } from 'maplibre-gl';
import type { FeatureCollection, Polygon } from 'geojson';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { SITE } from '@/lib/constants';
import AuthorityLookup from './AuthorityLookup';
import TimelineBar from './TimelineBar';
import { dayRange, fetchContracts, fetchEvents, fetchHotspots, fetchLeaderboard, fetchRoads, fetchSegmentCivic, fetchStats, fetchTimeline, searchIndiaPlaces } from './api';
import type { AuthorityRoadsGeojson, Bbox, Contributor, IndiaPlace, PotholeHotspot, PublicContract, PublicStats, RoadEvent, RoadSegment, TimelineData } from './api';
import './map-page.css';
import { rqiColorExpression, rqiLabel } from '@/components/map/rqiScale';

setWorkerUrl(workerUrl);
const INDIA: Bbox = { minLat: 6.2, maxLat: 37.2, minLon: 67.2, maxLon: 97.5 };
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const ROAD_OPACITY: ExpressionSpecification = ['case', ['<', ['get', 'sampleCount'], 3], .46, .95];
type Panel = 'overview' | 'people' | 'work';
type Layer = 'roads' | 'potholes' | 'coverage' | 'otherEvents' | 'contracts';
const eventNames: Record<string, string> = { BUMP: 'Strong bump', SPEED_BREAKER: 'Speed breaker', SWERVE: 'Sudden swerve', MANUAL_REPORT: 'Manual road report' };
const validRoad = (s: RoadSegment) => s.geometry.length > 1 && s.geometry.some((p) => p[0] !== s.geometry[0][0] || p[1] !== s.geometry[0][1]);
const roadsGeo = (xs: RoadSegment[]): FeatureCollection => ({ type: 'FeatureCollection', features: xs.filter(validRoad).map((s) => ({ type: 'Feature', properties: { ...s, geometry: undefined }, geometry: { type: 'LineString', coordinates: s.geometry.map(([a, b]) => [b, a]) } })) });
const eventsGeo = (xs: RoadEvent[]): FeatureCollection => ({ type: 'FeatureCollection', features: xs.filter((e) => e.type !== 'POTHOLE').map((e) => ({ type: 'Feature', properties: e, geometry: { type: 'Point', coordinates: [e.lon, e.lat] } })) });
const hotspotsGeo = (xs: PotholeHotspot[]): FeatureCollection => ({ type: 'FeatureCollection', features: xs.map((h) => ({ type: 'Feature', properties: { ...h, badgeCount: h.aggregateCount ?? h.detectionCount }, geometry: { type: 'Point', coordinates: [h.lon, h.lat] } })) });
const contractsGeo = (xs: PublicContract[], at?: string): FeatureCollection => ({ type: 'FeatureCollection', features: xs.filter((x) => x.geometry && (!at || !x.publishedAt || x.publishedAt.slice(0, 10) <= at)).map((x) => ({ type: 'Feature', properties: { id: x.id, roadName: x.roadName, city: x.city, contractorName: x.contractorName, tenderReference: x.tenderReference, status: x.status, agency: x.agency ?? '', dlpEndDate: x.dlpEndDate ?? x.guaranteeUntil ?? '', sanctionedEstimate: x.sanctionedEstimate ?? x.budget ?? null, contractorWorksWon: x.contractorWorksWon ?? null }, geometry: x.geometry! })) });
function coverageGeo(xs: RoadSegment[]): FeatureCollection { const cells = new Map<string, RoadSegment[]>(); xs.filter(validRoad).forEach((s) => { const a = Math.floor(s.centerLat * 4) / 4, b = Math.floor(s.centerLon * 4) / 4, key = `${a}:${b}`; cells.set(key, [...(cells.get(key) ?? []), s]); }); return { type: 'FeatureCollection', features: [...cells].map(([key, value]) => { const [a, b] = key.split(':').map(Number); return { type: 'Feature', properties: { count: value.length, minLat: a, maxLat: a + .25, minLon: b, maxLon: b + .25 }, geometry: { type: 'Point', coordinates: [value.reduce((n, x) => n + x.centerLon, 0) / value.length, value.reduce((n, x) => n + x.centerLat, 0) / value.length] } }; }) }; }
const placeName = (p: IndiaPlace) => p.address?.city ?? p.address?.town ?? p.address?.municipality ?? p.address?.village ?? p.display_name.split(',')[0];
const placeBox = (p: IndiaPlace): Bbox => ({ minLat: +p.boundingbox[0], maxLat: +p.boundingbox[1], minLon: +p.boundingbox[2], maxLon: +p.boundingbox[3] });
const mapBox = (m: MlMap): Bbox => { const b = m.getBounds(); return { minLat: b.getSouth(), maxLat: b.getNorth(), minLon: b.getWest(), maxLon: b.getEast() }; };
const date = (v?: string | null) => !v ? 'Not recorded' : new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const money = (n: number | null | undefined) => n == null || !Number.isFinite(n) ? 'Not stated' : `₹${Math.round(n).toLocaleString('en-IN')}`;
const dlpLabel = (end: string | null | undefined, status: string) => {
  if (!end) return status === 'under-guarantee' ? 'Under warranty (end date unknown)' : 'No warranty end on record';
  const active = end >= new Date().toISOString().slice(0, 10);
  return active ? `Under warranty until ${date(end)}` : `Warranty ended ${date(end)}`;
};
const scoreWord = (n: number) => rqiLabel(n);
const impactWord = (n: number) => n >= .67 ? 'High' : n >= .34 ? 'Medium' : 'Low';
function popupRows(titleText: string, note: string, rows: [string, string][], technical: [string, string][] = []) { const root = document.createElement('div'); root.className = 'br-popup'; const title = document.createElement('h3'); title.textContent = titleText; root.append(title); const lead = document.createElement('p'); lead.className = 'br-popup-note'; lead.textContent = note; root.append(lead); const add = (parent: HTMLElement, [label, value]: [string, string]) => { const p = document.createElement('p'), b = document.createElement('strong'); b.textContent = `${label}: `; p.append(b, value); parent.append(p); }; rows.forEach((row) => add(root, row)); if (technical.length) { const details = document.createElement('details'), summary = document.createElement('summary'); summary.textContent = 'Technical details'; details.append(summary); technical.forEach((row) => add(details, row)); root.append(details); } return root; }
function makePin(fill: string) { const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 80; const ctx = canvas.getContext('2d')!; ctx.scale(2, 2); ctx.beginPath(); ctx.moveTo(16, 39); ctx.bezierCurveTo(13, 32, 3, 24, 3, 15); ctx.arc(16, 15, 13, Math.PI, 0); ctx.bezierCurveTo(29, 24, 19, 32, 16, 39); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#a91e20'; ctx.stroke(); ctx.beginPath(); ctx.arc(16, 15, 8.5, 0, Math.PI * 2); ctx.fillStyle = '#fff8ee'; ctx.fill(); ctx.beginPath(); ctx.moveTo(10, 18); ctx.lineTo(13, 15); ctx.lineTo(11.5, 12); ctx.moveTo(13, 15); ctx.lineTo(17, 13); ctx.lineTo(20.5, 9.5); ctx.moveTo(17, 13); ctx.lineTo(20, 17); ctx.lineTo(22, 18.5); ctx.moveTo(17, 13); ctx.lineTo(15.5, 9); ctx.strokeStyle = '#a91e20'; ctx.lineWidth = 1.35; ctx.lineCap = 'round'; ctx.stroke(); return ctx.getImageData(0, 0, 64, 80); }
function accuracyCircle(lon: number, lat: number, radiusM: number): FeatureCollection<Polygon> { const points: [number, number][] = []; for (let i = 0; i <= 48; i++) { const angle = i / 48 * Math.PI * 2; points.push([lon + Math.cos(angle) * radiusM / (111_320 * Math.cos(lat * Math.PI / 180)), lat + Math.sin(angle) * radiusM / 110_540]); } return { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [points] } }] }; }
function setEvidenceOpacity(map: MlMap, faded: boolean) {
  map.setPaintProperty('road-ring', 'line-opacity', faded ? .12 : .9);
  map.setPaintProperty('roads', 'line-opacity', faded ? .08 : ROAD_OPACITY);
  map.setPaintProperty('hotspot-pulse', 'circle-opacity', faded ? 0 : ['case', ['==', ['get', 'confidence'], 'repeated'], .18, ['>=', ['get', 'maximumSeverity'], .67], .14, .06]);
  map.setPaintProperty('hotspots', 'icon-opacity', faded ? 0 : 1);
  map.setPaintProperty('hotspot-badge', 'circle-opacity', faded ? 0 : 1);
  map.setPaintProperty('hotspot-badge-label', 'text-opacity', faded ? 0 : 1);
  map.setPaintProperty('hotspot-clusters', 'icon-opacity', faded ? 0 : 1);
  map.setPaintProperty('hotspot-cluster-badge', 'circle-opacity', faded ? 0 : 1);
  map.setPaintProperty('hotspot-cluster-label', 'text-opacity', faded ? 0 : 1);
}
function Icon({ name }: { name: 'search' | 'layers' | 'data' | 'close' | 'back' }) { const paths = { search: <><circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/></>, layers: <><path d="m4 8 8-4 8 4-8 4-8-4Z"/><path d="m4 12 8 4 8-4M4 16l8 4 8-4"/></>, data: <path d="M5 19V9M12 19V5M19 19v-7"/>, close: <path d="m6 6 12 12M18 6 6 18"/>, back: <path d="m15 18-6-6 6-6"/> }; return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>; }

export default function MapPage() {
  const node = useRef<HTMLDivElement>(null), map = useRef<MlMap | null>(null), dataAbort = useRef<AbortController | null>(null), searchAbort = useRef<AbortController | null>(null), timer = useRef<number | undefined>(undefined), skipMove = useRef(false), scope = useRef<'india' | 'local'>('india'), selectedDay = useRef<string | undefined>(undefined), renderedDay = useRef<string | undefined>(undefined), contractsRef = useRef<PublicContract[]>([]);
  const [ready, setReady] = useState(false), [local, setLocal] = useState(false), [place, setPlace] = useState<IndiaPlace | null>(null), [query, setQuery] = useState(''), [results, setResults] = useState<IndiaPlace[]>([]), [searching, setSearching] = useState(false), [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false), [resolved, setResolved] = useState(false), [regionError, setRegionError] = useState(false), [roadCount, setRoadCount] = useState<number | null>(null), [lowRoadCount, setLowRoadCount] = useState(0), [hotspots, setHotspots] = useState<PotholeHotspot[]>([]), [eventCount, setEventCount] = useState(0), [truncated, setTruncated] = useState(false);
  const [stats, setStats] = useState<PublicStats | null>(null), [timeline, setTimeline] = useState<TimelineData | null>(null), [timelineFailed, setTimelineFailed] = useState(false), [dayIndex, setDayIndex] = useState(0), [people, setPeople] = useState<Contributor[]>([]), [period, setPeriod] = useState<'monthly' | 'lifetime'>('monthly'), [contracts, setContracts] = useState<PublicContract[]>([]), [errors, setErrors] = useState({ overview: false, people: false, work: false }), [panel, setPanel] = useState<Panel | null>(null), [layerOpen, setLayerOpen] = useState(false), [authorityOpen, setAuthorityOpen] = useState(false), [layers, setLayers] = useState<Record<Layer, boolean>>({ roads: true, potholes: true, coverage: false, otherEvents: false, contracts: false });
  const [authorityOverlayOn, setAuthorityOverlayOn] = useState(false);
  const [searchCollapsed, setSearchCollapsed] = useState(false);
  const [missionCollapsed, setMissionCollapsed] = useState(false);
  const applyAuthorityGeo = useCallback((geo: AuthorityRoadsGeojson | null) => {
    const m = map.current;
    if (!m?.getSource('authority')) return;
    if (!geo?.geometryAvailable || !geo.features.length) {
      (m.getSource('authority') as GeoJSONSource).setData(EMPTY);
      m.setLayoutProperty('authority', 'visibility', 'none');
      setAuthorityOverlayOn(false);
      return;
    }
    (m.getSource('authority') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: geo.features as FeatureCollection['features'],
    });
    m.setLayoutProperty('authority', 'visibility', 'visible');
    setAuthorityOverlayOn(true);
  }, []);
  useEffect(() => { if (window.innerWidth <= 700) { setSearchCollapsed(true); setMissionCollapsed(true); } }, []);
  contractsRef.current = contracts;
  const days = useMemo(() => timeline?.earliest && timeline.latest ? dayRange(timeline.earliest, timeline.latest) : [], [timeline]); selectedDay.current = days[dayIndex];
  const activity = timeline?.days.find((x) => x.day === selectedDay.current) ?? { sectionsNew: 0, conditionChanges: 0, potholeSignals: 0, segmentsUpdated: 0, avgRqi: null, eventCount: 0, day: '' };
  const activitySeries = useMemo(() => { const byDay = new Map(timeline?.days.map((x) => [x.day, x.segmentsUpdated + x.potholeSignals])); return days.map((d) => byDay.get(d) ?? 0); }, [days, timeline]);
  const load = useCallback(async (bbox: Bbox, mode: 'india' | 'local') => {
    const m = map.current;
    if (!m?.getSource('roads')) return;
    dataAbort.current?.abort();
    const ac = new AbortController();
    dataAbort.current = ac;
    setLoading(true);
    setResolved(false);
    try {
      const at = selectedDay.current;
      const [roads, potholes, events] = await Promise.all([
        fetchRoads(bbox, at, ac.signal),
        fetchHotspots(bbox, at, mode === 'india' ? 4 : m.getZoom(), ac.signal),
        fetchEvents(bbox, undefined, at, ac.signal),
      ]);
      const animate = Boolean(at && renderedDay.current && at !== renderedDay.current && !matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (animate) setEvidenceOpacity(m, true);
      const drawable = roads.filter(validRoad);
      (m.getSource('coverage') as GeoJSONSource).setData(coverageGeo(drawable));
      (m.getSource('roads') as GeoJSONSource).setData(mode === 'india' ? EMPTY : roadsGeo(drawable));
      (m.getSource('hotspots') as GeoJSONSource).setData(hotspotsGeo(potholes.hotspots));
      (m.getSource('other-events') as GeoJSONSource).setData(eventsGeo(events));
      (m.getSource('contracts') as GeoJSONSource).setData(contractsGeo(contractsRef.current, at));
      if (animate) window.setTimeout(() => { if (map.current === m) setEvidenceOpacity(m, false); }, 32);
      renderedDay.current = at;
      setRoadCount(drawable.length);
      setLowRoadCount(drawable.filter((road) => road.sampleCount < 3).length);
      setHotspots(potholes.hotspots);
      setEventCount(events.filter((event) => event.type !== 'POTHOLE').length);
      setTruncated(potholes.truncated);
      setRegionError(false);
    } catch (error) {
      if ((error as Error).name !== 'AbortError') setRegionError(true);
    } finally {
      if (!ac.signal.aborted) { setLoading(false); setResolved(true); }
    }
  }, []);
  const choose = useCallback((p: IndiaPlace) => { const m = map.current; if (!m) return; const b = placeBox(p); scope.current = 'local'; skipMove.current = true; setLocal(true); setPlace(p); setQuery(placeName(p)); setResults([]); setMessage(''); m.fitBounds([[b.minLon, b.minLat], [b.maxLon, b.maxLat]], { padding: innerWidth < 640 ? 55 : 90, maxZoom: 14, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650 }); void load(b, 'local'); }, [load]);
  const allIndia = () => { const m = map.current; if (!m) return; scope.current = 'india'; setLocal(false); setPlace(null); setResults([]); setMessage(''); m.fitBounds([[INDIA.minLon, INDIA.minLat], [INDIA.maxLon, INDIA.maxLat]], { padding: 40, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650 }); void load(INDIA, 'india'); };
  const retryTimeline = async () => {
    setTimelineFailed(false);
    try {
      const next = await fetchTimeline();
      setTimeline(next);
      const count = next.earliest && next.latest ? dayRange(next.earliest, next.latest).length : 0;
      setDayIndex(Math.max(0, count - 1));
    } catch {
      setTimelineFailed(true);
    }
  };
  const search = async (e: FormEvent) => { e.preventDefault(); if (!query.trim()) { setMessage('Type a city or town in India.'); return; } searchAbort.current?.abort(); const ac = new AbortController(); searchAbort.current = ac; setSearching(true); setMessage(''); setResults([]); try { const found = await searchIndiaPlaces(query.trim(), ac.signal); if (!found.length) setMessage('We could not find that place in India. Check the spelling or try a nearby city.'); else if (found.length === 1) choose(found[0]); else setResults(found); } catch (error) { if ((error as Error).name !== 'AbortError') setMessage('Place search is unavailable right now. You can still explore the map.'); } finally { if (!ac.signal.aborted) setSearching(false); } };
  useEffect(() => { if (!node.current) return; const m = new MlMap({ container: node.current, center: [79.5, 22.3], zoom: 4.15, minZoom: 3.5, maxZoom: 19, maxBounds: [[61, 1], [104, 40.5]], attributionControl: false, style: 'https://tiles.openfreemap.org/styles/dark' }); map.current = m; m.addControl(new NavigationControl({ showCompass: false }), 'bottom-right'); m.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    m.on('load', () => { m.addSource('india', { type: 'geojson', data: '/india-simplified.geojson' }); m.addLayer({ id: 'india-halo', type: 'line', source: 'india', paint: { 'line-color': '#fff', 'line-width': 14 } }); m.addLayer({ id: 'india-line', type: 'line', source: 'india', paint: { 'line-color': '#77736c', 'line-width': 1.3 } }); for (const layer of m.getStyle().layers ?? []) { if (/^boundary_|^admin_|^border_/i.test(layer.id) || /boundary|disputed|admin.?country/i.test(layer.id)) m.setLayoutProperty(layer.id, 'visibility', 'none'); } m.addImage('pothole-low', makePin('#e66b61'), { pixelRatio: 2 }); m.addImage('pothole-mid', makePin('#d43c34'), { pixelRatio: 2 }); m.addImage('pothole-high', makePin('#a91e20'), { pixelRatio: 2 }); m.addSource('coverage', { type: 'geojson', data: EMPTY }); m.addSource('authority', { type: 'geojson', data: EMPTY }); m.addSource('roads', { type: 'geojson', data: EMPTY }); m.addSource('hotspots', { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 36, clusterMaxZoom: 17, clusterProperties: { totalSignals: ['+', ['get', 'badgeCount']] } }); m.addSource('other-events', { type: 'geojson', data: EMPTY, cluster: true, clusterRadius: 40 }); m.addSource('contracts', { type: 'geojson', data: EMPTY }); m.addSource('accuracy', { type: 'geojson', data: EMPTY });
      m.addLayer({ id: 'coverage-ring', type: 'circle', source: 'coverage', layout: { visibility: 'none' }, paint: { 'circle-radius': 11, 'circle-color': '#fff', 'circle-stroke-color': '#d55a17', 'circle-stroke-width': 2 } }); m.addLayer({ id: 'coverage', type: 'circle', source: 'coverage', layout: { visibility: 'none' }, paint: { 'circle-radius': 6, 'circle-color': '#df651f' } }); m.addLayer({ id: 'accuracy-fill', type: 'fill', source: 'accuracy', paint: { 'fill-color': '#b82b2d', 'fill-opacity': .12 } }); m.addLayer({ id: 'accuracy-line', type: 'line', source: 'accuracy', paint: { 'line-color': '#a91e20', 'line-opacity': .6, 'line-dasharray': [2, 2] } }); m.addLayer({ id: 'authority', type: 'line', source: 'authority', layout: { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#c4923a', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2, 15, 5], 'line-dasharray': [2, 1.5], 'line-opacity': .88 } }); m.addLayer({ id: 'contracts', type: 'line', source: 'contracts', layout: { visibility: 'none' }, paint: { 'line-color': '#28618f', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2, 15, 7], 'line-dasharray': [2, 1] } }); m.addLayer({ id: 'road-ring', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 6, 15, 13], 'line-opacity': .9, 'line-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'roads', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': rqiColorExpression as unknown as string, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 3.5, 15, 9], 'line-opacity': ROAD_OPACITY, 'line-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'hotspot-pulse', type: 'circle', source: 'hotspots', filter: ['!', ['has', 'point_count']], paint: { 'circle-radius': 16, 'circle-color': '#b82b2d', 'circle-opacity': ['case', ['==', ['get', 'confidence'], 'repeated'], .18, ['>=', ['get', 'maximumSeverity'], .67], .14, .06], 'circle-opacity-transition': { duration: 260 }, 'circle-blur': .35 } }); m.addLayer({ id: 'hotspots', type: 'symbol', source: 'hotspots', filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['step', ['get', 'maximumSeverity'], 'pothole-low', .34, 'pothole-mid', .67, 'pothole-high'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true }, paint: { 'icon-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'hotspot-badge', type: 'circle', source: 'hotspots', filter: ['all', ['!', ['has', 'point_count']], ['>', ['get', 'badgeCount'], 1]], paint: { 'circle-radius': 8, 'circle-translate': [11, -27], 'circle-color': '#211d19', 'circle-stroke-color': '#fff8ee', 'circle-stroke-width': 1.5, 'circle-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'hotspot-badge-label', type: 'symbol', source: 'hotspots', filter: ['all', ['!', ['has', 'point_count']], ['>', ['get', 'badgeCount'], 1]], layout: { 'text-field': ['to-string', ['get', 'badgeCount']], 'text-size': 9, 'text-allow-overlap': true, 'text-offset': [.92, -2.25] }, paint: { 'text-color': '#fff', 'text-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'hotspot-clusters', type: 'symbol', source: 'hotspots', filter: ['has', 'point_count'], layout: { 'icon-image': 'pothole-high', 'icon-anchor': 'bottom', 'icon-allow-overlap': true }, paint: { 'icon-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'hotspot-cluster-badge', type: 'circle', source: 'hotspots', filter: ['has', 'point_count'], paint: { 'circle-radius': 9, 'circle-translate': [11, -27], 'circle-color': '#211d19', 'circle-stroke-color': '#fff8ee', 'circle-stroke-width': 1.5, 'circle-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'hotspot-cluster-label', type: 'symbol', source: 'hotspots', filter: ['has', 'point_count'], layout: { 'text-field': ['to-string', ['get', 'totalSignals']], 'text-size': 9, 'text-allow-overlap': true, 'text-offset': [.92, -2.25] }, paint: { 'text-color': '#fff', 'text-opacity-transition': { duration: 260 } } }); m.addLayer({ id: 'other-events', type: 'circle', source: 'other-events', layout: { visibility: 'none' }, paint: { 'circle-radius': 6, 'circle-color': '#3d5367', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
      const popup = new Popup({ maxWidth: '320px' }); m.on('click', 'coverage', (e) => { const p = e.features?.[0]?.properties; if (!p) return; const b = { minLat: +p.minLat, maxLat: +p.maxLat, minLon: +p.minLon, maxLon: +p.maxLon }; scope.current = 'local'; skipMove.current = true; setLocal(true); setPlace(null); m.fitBounds([[b.minLon, b.minLat], [b.maxLon, b.maxLat]], { padding: 80, maxZoom: 13 }); void load(b, 'local'); });
      m.on('click', 'hotspot-clusters', async (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature || feature.geometry.type !== 'Point') return;
        const clusterId = Number(feature.properties?.cluster_id);
        const zoom = await (m.getSource('hotspots') as GeoJSONSource).getClusterExpansionZoom(clusterId);
        m.easeTo({ center: feature.geometry.coordinates as [number, number], zoom, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520 });
        scope.current = 'local';
        setLocal(true);
        setPlace(null);
      });
      m.on('click', 'authority', (e: MapLayerMouseEvent) => { const p = e.features?.[0]?.properties; if (!p) return; popup.setLngLat(e.lngLat).setDOMContent(popupRows(String(p.name || p.ref || 'Mapped reference road'), 'OpenStreetMap reference overlay — not an official maintenance assignment and not road-condition evidence.', [['Map number', p.ref ? String(p.ref) : 'Not recorded'], ['Class', p.highwayClass ? String(p.highwayClass).replace(/_/g, ' ') : 'Not recorded'], ['State / UT', p.stateUt ? String(p.stateUt) : 'Often missing on a single way']], [['OSM way', p.osmId != null ? String(p.osmId) : 'Not recorded']])).addTo(m); });
      m.on('click', 'contracts', (e: MapLayerMouseEvent) => {
        const p = e.features?.[0]?.properties; if (!p) return;
        popup.setLngLat(e.lngLat).setDOMContent(popupRows(
          p.roadName ? String(p.roadName) : 'Published road work',
          'Civic ledger / tender copy linked to this stretch. BetterRoads does not verify award authenticity.',
          [
            ['Contractor', p.contractorName ? String(p.contractorName) : 'Not stated'],
            ['Agency', p.agency ? String(p.agency) : 'Not stated'],
            ['Sanction / budget', money(p.sanctionedEstimate == null ? null : +p.sanctionedEstimate)],
            ['Warranty', dlpLabel(p.dlpEndDate ? String(p.dlpEndDate) : null, String(p.status || ''))],
            ['Status', String(p.status || '—')],
          ],
          [
            ['Tender reference', p.tenderReference ? String(p.tenderReference) : 'Not stated'],
            ['City', p.city ? String(p.city) : 'Not stated'],
            ['Contractor works on record', p.contractorWorksWon == null ? '—' : String(p.contractorWorksWon)],
          ],
        )).addTo(m);
      });
      m.on('click', 'roads', (e: MapLayerMouseEvent) => {
        const p = e.features?.[0]?.properties; if (!p) return;
        const n = +p.rqi;
        const segmentKey = String(p.segmentKey);
        popup.setLngLat(e.lngLat).setDOMContent(popupRows(`${Math.round(n)} / 100 · ${scoreWord(n)}`, 'Condition as measured by accepted journeys. Loading civic ledger…', [['Accepted journey samples', String(p.sampleCount)], ['Reports by this date', String(p.eventCount)], ['Last evidence', date(p.lastEvidenceAt)]], [['Road reference', segmentKey], ['Position wording', 'Recorded section centre']])).addTo(m);
        void fetchSegmentCivic(segmentKey).then((civic) => {
          const top = civic.contracts[0];
          const rows: [string, string][] = [
            ['Accepted journey samples', String(p.sampleCount)],
            ['Reports by this date', String(p.eventCount)],
            ['Last evidence', date(p.lastEvidenceAt)],
          ];
          if (top) {
            rows.push(
              ['Who paved (ledger)', top.contractorName],
              ['Agency', top.agency ?? 'Not stated'],
              ['Sanction', money(top.sanctionedEstimate ?? top.awardedBid)],
              ['Warranty', dlpLabel(top.dlpEndDate ?? top.guaranteeUntil, top.status)],
            );
          }
          const officials = civic.officials.slice(0, 3).map((o) => `${o.role}${o.officeOrWard ? ` ${o.officeOrWard}` : ''}: ${o.personName ?? '—'}`).join(' · ');
          popup.setDOMContent(popupRows(
            `${Math.round(n)} / 100 · ${scoreWord(n)}`,
            top ? 'Condition plus published civic ledger for this section.' : 'Condition as measured by accepted journeys. No published ledger link for this cell yet.',
            rows,
            [
              ['Road reference', segmentKey],
              ['Tender', top?.tenderReference ?? '—'],
              ['Representatives (names only)', officials || 'None loaded'],
              ['Note', civic.disclaimer],
            ],
          ));
        }).catch(() => undefined);
      });
      m.on('click', 'hotspots', (e: MapLayerMouseEvent) => { const f = e.features?.[0], p = f?.properties; if (!f || !p || f.geometry.type !== 'Point') return; if (p.confidence === 'regional') { m.easeTo({ center: f.geometry.coordinates as [number, number], zoom: Math.min(11, m.getZoom() + 4), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600 }); scope.current = 'local'; setLocal(true); setPlace(null); return; } const accuracy = p.accuracyM == null ? null : +p.accuracyM; (m.getSource('accuracy') as GeoJSONSource).setData(accuracy ? accuracyCircle(+p.lon, +p.lat, accuracy) : EMPTY); const title = p.confidence === 'repeated' ? 'Repeatedly detected' : 'Possible pothole'; const precision = accuracy ? `Approximate position · ±${Math.round(accuracy)} m GPS radius` : 'Recorded position · GPS precision was not recorded'; popup.setLngLat(f.geometry.coordinates as [number, number]).setDOMContent(popupRows(title, 'Automatic sensor evidence detected by this date — repair status is not recorded.', [['Detections', String(p.detectionCount)], ['Accepted journeys', String(p.distinctJourneyCount)], ['First detected', date(p.firstDetectedAt)], ['Last detected', date(p.lastDetectedAt)], ['Severity', `${impactWord(+p.maximumSeverity)} · ${Math.round(+p.averageSeverity * 100)}% average`], ['GPS precision', precision]], [['Hotspot reference', String(p.id)]])).addTo(m); }); m.on('click', 'other-events', (e: MapLayerMouseEvent) => { const p = e.features?.[0]?.properties; if (!p) return; const precision = p.accuracyM == null ? 'GPS precision was not recorded' : `±${Math.round(+p.accuracyM)} m`; popup.setLngLat(e.lngLat).setDOMContent(popupRows(eventNames[p.type] ?? 'Road event', 'Shown separately from automatic pothole evidence.', [['Recorded', date(p.occurredAt)], ['Severity', `${impactWord(+p.severity)} · ${Math.round(+p.severity * 100)}%`], ['Travel speed', p.speedKmh == null ? 'Not recorded' : `${Math.round(+p.speedKmh)} km/h`], ['GPS precision', precision]], [['Report reference', String(p.id)], ['Road reference', p.segmentKey ? String(p.segmentKey) : 'Not recorded'], ['Recorded point', `${(+p.lat).toFixed(5)}, ${(+p.lon).toFixed(5)}`]])).addTo(m); });
      ['coverage', 'hotspot-clusters', 'hotspots', 'roads', 'authority', 'other-events', 'contracts'].forEach((layer) => {
        m.on('mouseenter', layer, () => { m.getCanvas().style.cursor = 'pointer'; });
        m.on('mouseleave', layer, () => { m.getCanvas().style.cursor = ''; });
      });
      setReady(true); });
    m.on('dragstart', () => { if (scope.current === 'local') setPlace(null); }); m.on('moveend', () => { if (skipMove.current) { skipMove.current = false; return; } if (scope.current === 'india') return; clearTimeout(timer.current); timer.current = window.setTimeout(() => void load(mapBox(m), 'local'), 300); }); const ro = new ResizeObserver(() => m.resize()); ro.observe(node.current); return () => { ro.disconnect(); clearTimeout(timer.current); dataAbort.current?.abort(); searchAbort.current?.abort(); m.remove(); map.current = null; }; }, [load]);
  // Current evidence must remain usable even when the optional history index
  // fails or is empty. When the index arrives, the same effect reloads the
  // selected historical date.
  useEffect(() => { if (ready) void load(scope.current === 'india' ? INDIA : mapBox(map.current!), scope.current); }, [ready, dayIndex, days.length, load]);
  useEffect(() => { if (ready && window.innerWidth <= 700 && scope.current === 'india') map.current?.fitBounds([[INDIA.minLon, INDIA.minLat], [INDIA.maxLon, INDIA.maxLat]], { padding: { top: 190, right: 24, bottom: 150, left: 24 }, duration: 0 }); }, [ready]);
  useEffect(() => { let stop = false; Promise.allSettled([fetchStats(), fetchTimeline(), fetchContracts()]).then(([a, b, c]) => { if (stop) return; if (a.status === 'fulfilled') setStats(a.value); else setErrors((x) => ({ ...x, overview: true })); if (b.status === 'fulfilled') { setTimeline(b.value); const count = b.value.earliest && b.value.latest ? dayRange(b.value.earliest, b.value.latest).length : 0; setDayIndex(Math.max(0, count - 1)); } else { setTimelineFailed(true); setErrors((x) => ({ ...x, overview: true })); } if (c.status === 'fulfilled') setContracts(c.value); else setErrors((x) => ({ ...x, work: true })); }); return () => { stop = true; }; }, []);
  useEffect(() => { let stop = false; fetchLeaderboard(period).then((x) => { if (!stop) setPeople(x); }).catch(() => { if (!stop) setErrors((x) => ({ ...x, people: true })); }); return () => { stop = true; }; }, [period]);
  useEffect(() => { if (!ready) return; const m = map.current!; ['road-ring', 'roads'].forEach((id) => m.setLayoutProperty(id, 'visibility', layers.roads ? 'visible' : 'none')); ['hotspot-pulse', 'hotspots', 'hotspot-badge', 'hotspot-badge-label', 'hotspot-clusters', 'hotspot-cluster-badge', 'hotspot-cluster-label'].forEach((id) => m.setLayoutProperty(id, 'visibility', layers.potholes ? 'visible' : 'none')); ['coverage-ring', 'coverage'].forEach((id) => m.setLayoutProperty(id, 'visibility', layers.coverage ? 'visible' : 'none')); m.setLayoutProperty('other-events', 'visibility', layers.otherEvents ? 'visible' : 'none'); m.setLayoutProperty('contracts', 'visibility', layers.contracts ? 'visible' : 'none'); }, [ready, layers]);
  const statsRows = stats ? [['Distance recorded', `${stats.kmRidden.toLocaleString('en-IN')} km`], ['Measured road sections', stats.segments.toLocaleString('en-IN')], ['Road reports found', stats.events.toLocaleString('en-IN')], ['Accepted journeys', stats.journeys.toLocaleString('en-IN')], ['Days of data', stats.daysOfData.toLocaleString('en-IN')], ['Average condition score', stats.avgRqi == null ? 'Not enough data' : `${Math.round(stats.avgRqi)} / 100`]] : [];
  const emptyCity = !!place && resolved && !regionError && roadCount === 0 && hotspots.length === 0, noIndia = !local && resolved && !regionError && roadCount === 0 && hotspots.length === 0 && (stats?.segments ?? 0) === 0; const possible = hotspots.find((h) => h.confidence === 'possible'); const newestEvidence = hotspots.map((h) => h.lastDetectedAt).sort().at(-1); const viewingLatest = dayIndex === days.length - 1; const stale = viewingLatest && newestEvidence ? Date.now() - new Date(newestEvidence).getTime() > 30 * 86_400_000 : false; const targetRoadCount = Math.min(3, lowRoadCount); const mission = roadCount === 0 ? { title: `Put ${place ? placeName(place) : 'this city'} on the map.`, body: 'Record the first accepted road journey.' } : lowRoadCount > 0 ? { title: `Strengthen the evidence on ${targetRoadCount} ${targetRoadCount === 1 ? 'road' : 'roads'}.`, body: 'Repeat a route so its condition is supported by more journeys.' } : possible ? { title: 'Help check this pothole signal again.', body: 'A separate accepted journey can strengthen the evidence.' } : stale ? { title: 'Refresh your city’s road evidence.', body: 'The newest visible evidence is more than 30 days old.' } : { title: 'Keep this public record current.', body: hotspots.some((h) => h.confidence === 'repeated') ? 'Milestone: this view includes a repeatedly detected hotspot.' : 'Every accepted journey strengthens the shared map.' };
  return <div className="map-page"><header className="map-header"><a href="/" className="map-wordmark">{SITE.wordmark}<span>.</span></a><p>Road evidence across India</p><a href="/app">Start mapping</a></header><main className="map-stage"><div ref={node} className="map-canvas" aria-label="Interactive historical map of road evidence across India" />
    <section className={`map-search-card ${searchCollapsed ? 'is-collapsed' : ''}`}>
      {searchCollapsed ? (
        <button className="map-widget-toggle" aria-label="Open search" onClick={() => setSearchCollapsed(false)}><Icon name="search"/></button>
      ) : (
        <>
          <button className="map-widget-close" aria-label="Collapse search" onClick={() => setSearchCollapsed(true)}><Icon name="close"/></button>
          {local && <button className="map-back" onClick={allIndia}><Icon name="back"/> See all of India</button>}<h1>{place ? placeName(place) : local ? 'Road evidence nearby' : 'Pothole signals across India'}</h1><p>{local ? 'Road condition and automatic pothole signals recorded by the selected date.' : 'Red pins show aggregated automatic pothole signals. Select one to inspect its region.'}</p><form className="map-search" onSubmit={search}><Icon name="search"/><label className="sr-only" htmlFor="place">City or town</label><input id="place" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a city or town" autoComplete="off"/><button disabled={searching}>{searching ? 'Finding…' : 'Find'}</button></form>{message && <p className="map-message" role="status">{message}</p>}{results.length > 0 && <div className="map-results"><b>Choose a place</b>{results.map((p) => <button key={p.place_id} onClick={() => choose(p)}><strong>{placeName(p)}</strong><span>{p.display_name}</span></button>)}<small>Place search by OpenStreetMap</small></div>}
        </>
      )}
    </section>
    <div className="map-actions"><button className={layerOpen ? 'active' : ''} onClick={() => { setLayerOpen(!layerOpen); setAuthorityOpen(false); }}><Icon name="layers"/> Layers</button><button className={authorityOpen ? 'active' : ''} onClick={() => { setAuthorityOpen(!authorityOpen); setLayerOpen(false); }}><Icon name="data"/> Authority</button><button className={panel ? 'active' : ''} onClick={() => setPanel(panel ? null : 'overview')}><Icon name="data"/> Data</button></div>
    {layerOpen && <section className="map-layer-card"><CardHead title="Map layers" close={() => setLayerOpen(false)}/>{([['potholes', 'Automatic pothole signals', `${hotspots.length} hotspots in this view.`], ['roads', 'Road condition', 'Green is good; amber and red need attention.'], ['coverage', 'Coverage beacons', 'Saffron markers show measured areas.'], ['otherEvents', 'Other road events', `${eventCount} bumps, swerves, breakers, or manual reports.`], ['contracts', 'Road ledger (who paved)', `${contracts.length} published tenders — contractor, sanction, warranty.`]] as [Layer, string, string][]).map(([key, title, note]) => <label key={key}><input type="checkbox" checked={layers[key]} onChange={() => setLayers((x) => ({ ...x, [key]: !x[key] }))}/><span><strong>{title}</strong><small>{note}</small></span></label>)}<p className="map-note">Potholes are automatic sensor detections only. Repeated means at least two separate accepted journeys—not a confirmed defect. Ledger rows repeat public tenders; they are not legal proof.</p></section>}
    {authorityOpen && <AuthorityLookup onClose={() => { applyAuthorityGeo(null); setAuthorityOpen(false); }} onAuthorityGeo={(geo) => applyAuthorityGeo(geo)} />}
    <div className="map-legend"><span><i className="pin-key"/>Pothole signal</span><span><i className="good"/>Good</span><span><i className="warn"/>Attention</span><span><i className="poor"/>Poor</span>{authorityOverlayOn && <span><i className="authority-key"/>Authority map</span>}</div>{loading && <div className="map-loading">Updating evidence…</div>}{truncated && <div className="map-truncated">Zoom in to see all signals in this area.</div>}
    {local && resolved && !regionError && !emptyCity && <aside className={`map-mission ${missionCollapsed ? 'is-collapsed' : ''}`}>
      {missionCollapsed ? <button className="map-widget-toggle" aria-label="Open mission" onClick={() => setMissionCollapsed(false)}><Icon name="data"/></button> : <><button className="map-widget-close" aria-label="Collapse mission" onClick={() => setMissionCollapsed(true)}><Icon name="close"/></button><h2>{mission.title}</h2><p>{mission.body}</p><a href="/app">Open the app</a><small>Use a securely mounted phone. Never interact while driving.</small></>}
    </aside>}
    {!local && resolved && !regionError && !noIndia && <aside className={`map-mission map-mission-national ${missionCollapsed ? 'is-collapsed' : ''}`}>
      {missionCollapsed ? <button className="map-widget-toggle" aria-label="Open mission" onClick={() => setMissionCollapsed(false)}><Icon name="data"/></button> : <><button className="map-widget-close" aria-label="Collapse mission" onClick={() => setMissionCollapsed(true)}><Icon name="close"/></button><h2>{mission.title}</h2><p>{mission.body}</p><a href="/app">Open the app</a><small>Use a securely mounted phone. Never interact while driving.</small></>}
    </aside>}
    {!authorityOpen && regionError && <State title="Road evidence is unavailable." body="The base map still works. Try loading this area again." action="Try again" onClick={() => void load(scope.current === 'india' ? INDIA : mapBox(map.current!), scope.current)}/>} {!authorityOpen && emptyCity && <State title={`Put ${placeName(place!)} on the map.`} body="Record a journey with your phone securely mounted. Never interact while driving." action={`Start mapping ${placeName(place!)}`} href="/app"/>} {!authorityOpen && noIndia && <State title="India’s road record is waiting for its first journey." body="Start a safe, phone-mounted journey and help create public evidence." action="Start mapping" href="/app"/>}
    {panel && <aside className="map-panel"><CardHead title="What this map knows" close={() => setPanel(null)}/><nav>{([['overview', 'Overview'], ['people', 'People'], ['work', 'Road work']] as [Panel, string][]).map(([key, label]) => <button type="button" className={panel === key ? 'active' : ''} onClick={() => setPanel(key)} key={key}>{label}</button>)}</nav><div className="map-panel-body">{panel === 'overview' && <><h3>Shared road evidence</h3><p>Network totals cover all public data. The map itself is filtered to the selected date.</p>{errors.overview && <em>Some totals could not be loaded.</em>}<div className="map-stats">{statsRows.map(([a, b]) => <div key={a}><strong>{b}</strong><span>{a}</span></div>)}</div><Details rows={[['Selected date', date(selectedDay.current)], ['Roads in this view', roadCount == null ? 'Loading' : String(roadCount)], ['Pothole hotspots', String(hotspots.length)]]}/><h3>How confidence works</h3><p>One accepted journey is a possible pothole. Two separate accepted journeys make it repeatedly detected. Neither label claims a confirmed or unresolved defect.</p></>}{panel === 'people' && <><div className="map-section"><div><h3>People mapping roads</h3><p>Only people who chose to appear publicly.</p></div><select value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}><option value="monthly">This month</option><option value="lifetime">All time</option></select></div>{errors.people ? <em>Contributor data could not be loaded.</em> : !people.length ? <p>No contributors have chosen to appear yet.</p> : <ol className="map-people">{people.map((x, i) => <li key={x.id}><b>{i + 1}</b><div><strong>{x.name}</strong><p>{x.mappedKm} km · {x.journeyCount} accepted journeys</p><small>Mapping since {date(x.contributingSince)} · Last contribution {date(x.lastContributionAt)}</small></div></li>)}</ol>}</>}{panel === 'work' && <><h3>Published road work</h3><p>Turn on the road-work layer to see records published by the selected date.</p>{errors.work ? <em>Road work records could not be loaded.</em> : !contracts.length ? <p>No road work records have been published yet.</p> : <div className="map-contracts">{contracts.map((x) => <article key={x.id}><header><h4>{x.roadName}</h4><span>{x.status}</span></header><p>{x.city}{x.ward ? ` · Ward ${x.ward}` : ''}</p><Details rows={[['Contractor', x.contractorName], ['Tender reference', x.tenderReference ?? 'Not provided'], ['Work starts', date(x.startDate)], ['Work ends', date(x.endDate)], ['Published budget', x.budget == null ? 'Not provided' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(x.budget)], ['Guarantee until', date(x.guaranteeUntil)], ['Published', date(x.publishedAt)], ['Map shape', x.geometry ? 'Available' : 'Not provided']]}/></article>)}</div>}</>}</div></aside>}
    {days.length > 0 && <TimelineBar days={days} activity={activitySeries} selectedIndex={dayIndex} onSelect={setDayIndex} summary={activity} isLoading={loading}/>} {timelineFailed && <section className="map-timeline-error" role="alert"><div><strong>History is unavailable.</strong><span>The current map still works.</span></div><button type="button" onClick={() => void retryTimeline()}>Try again</button></section>}</main></div>;
}
function CardHead({ title, close }: { title: string; close: () => void }) { return <div className="map-card-head"><h2>{title}</h2><button aria-label="Close" onClick={close}><Icon name="close"/></button></div>; }
function Details({ rows }: { rows: [string, string][] }) { return <dl className="map-details">{rows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>; }
function State({ title, body, action, href, onClick }: { title: string; body: string; action: string; href?: string; onClick?: () => void }) { return <section className="map-state"><h2>{title}</h2><p>{body}</p>{href ? <a href={href}>{action}</a> : <button onClick={onClick}>{action}</button>}</section>; }
