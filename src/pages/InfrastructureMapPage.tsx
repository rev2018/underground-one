import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roadsForCity } from '../data/roads';
import { utilitiesForCity } from '../data/utilities';
import { useAppStore } from '../store/AppStore';
import InfraMap, { DEFAULT_LAYERS, type MapLayers } from '../components/InfraMap';
import { Panel, Button, RiskBadge } from '../components/ui';
import { fmtDate } from '../lib/format';
import { daysSince } from '../lib/engine';
import { historyForRoad } from '../data/history';
import type { Department, Project, Road, UtilitySegment } from '../data/types';
import type { ConflictGroup } from '../lib/engine';
import { useOsmRoads } from '../hooks/useOsmRoads';
import { roadClassLabel, type OsmRoadFeature } from '../lib/openStreetMap';
import { getDrivingRoute, type DrivingRoute } from '../lib/osrm';

const LAYER_LABELS: { key: keyof MapLayers; label: string }[] = [
  { key: 'roads', label: 'OpenStreetMap road network' },
  { key: 'water', label: 'Water utility alignments' },
  { key: 'electricity', label: 'Electricity alignments' },
  { key: 'gas', label: 'Gas alignments' },
  { key: 'sewerage', label: 'Sewerage alignments' },
  { key: 'telecom', label: 'Telecom alignments' },
  { key: 'activeProjects', label: 'Active project locations' },
  { key: 'plannedProjects', label: 'Planned project locations' },
  { key: 'conflictZones', label: 'Verified conflict zones' },
  { key: 'highRisk', label: 'Verified high-risk roads' },
];

function coordinateLabel(point: [number, number] | null): string {
  return point ? `${point[0].toFixed(5)}, ${point[1].toFixed(5)}` : 'Not selected';
}

export default function InfrastructureMapPage() {
  const [layers, setLayers] = useState<MapLayers>(DEFAULT_LAYERS);
  const [selectedDemoRoad, setSelectedDemoRoad] = useState<Road | null>(null);
  const [selectedOsmRoadId, setSelectedOsmRoadId] = useState<number | null>(null);
  const [routeMode, setRouteMode] = useState(false);
  const [routeStart, setRouteStart] = useState<[number, number] | null>(null);
  const [routeEnd, setRouteEnd] = useState<[number, number] | null>(null);
  const [route, setRoute] = useState<DrivingRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const { projects, conflicts, cityId, city } = useAppStore();
  const navigate = useNavigate();
  const demoRoads = useMemo(() => roadsForCity(cityId), [cityId]);
  const utilities = useMemo(() => utilitiesForCity(cityId), [cityId]);
  const { roads: osmRoads, loading: osmLoading, error: osmError, refresh: refreshOsmRoads } = useOsmRoads(cityId, city.lat, city.lng);
  const selectedOsmRoad = osmRoads.find((road) => road.id === selectedOsmRoadId) ?? null;

  useEffect(() => {
    setSelectedDemoRoad(null);
    setSelectedOsmRoadId(null);
    setRouteMode(false);
    setRouteStart(null);
    setRouteEnd(null);
    setRoute(null);
    setRouteError(null);
  }, [cityId]);

  useEffect(() => {
    if (!routeStart || !routeEnd) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setRouteLoading(true);
      setRouteError(null);
      setRoute(null);
      getDrivingRoute(routeStart, routeEnd, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) setRoute(result);
        })
        .catch((reason: unknown) => {
          if (!controller.signal.aborted) setRouteError(reason instanceof Error ? reason.message : 'Unable to calculate route.');
        })
        .finally(() => {
          if (!controller.signal.aborted) setRouteLoading(false);
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [routeStart, routeEnd]);

  const toggle = (key: keyof MapLayers) => setLayers((current) => ({ ...current, [key]: !current[key] }));
  const roadProjects = selectedDemoRoad ? projects.filter((project) => project.roadId === selectedDemoRoad.id && project.status !== 'Completed') : [];
  const roadConflict = selectedDemoRoad ? conflicts.find((conflict) => conflict.roadId === selectedDemoRoad.id) : undefined;
  const roadHistory = selectedDemoRoad ? historyForRoad(selectedDemoRoad.id) : [];

  function beginRouteSelection() {
    setRoute(null);
    setRouteError(null);
    setRouteStart(null);
    setRouteEnd(null);
    setRouteMode(true);
  }

  function clearRoute() {
    setRouteMode(false);
    setRouteStart(null);
    setRouteEnd(null);
    setRoute(null);
    setRouteError(null);
    setRouteLoading(false);
  }

  function handleMapCoordinateClick(position: [number, number]) {
    if (!routeMode) return;
    if (!routeStart || routeEnd) {
      setRouteStart(position);
      setRouteEnd(null);
      setRoute(null);
      setRouteError(null);
    } else {
      setRouteEnd(position);
      setRouteMode(false);
    }
  }

  return (
    <div className="grid grid-cols-4 gap-4 h-[calc(100vh-104px)]">
      <div className="col-span-1 space-y-3 overflow-y-auto pr-1">
        <Panel title={`Live OpenStreetMap — ${city.name}`}>
          <div className="space-y-2 text-[12px]" style={{ color: 'var(--text-dim)' }}>
            <div className="flex items-center justify-between gap-2">
              <span>Road geometry</span>
              <strong style={{ color: osmError ? 'var(--risk-high)' : osmLoading ? 'var(--text-faint)' : 'var(--risk-low)' }}>
                {osmLoading ? 'Loading' : osmError ? 'Unavailable' : osmRoads.length === 0 ? 'No features' : 'Connected'}
              </strong>
            </div>
            <div>{osmLoading ? 'Requesting mapped road features for the area around the city centre…' : osmError ? osmError : `${osmRoads.length.toLocaleString()} named road features loaded from OpenStreetMap.`}</div>
            <div className="text-[10.5px]" style={{ color: 'var(--text-faint)' }}>
              Search area: approximately 9 km × 9 km around the selected city centre. The map tiles remain available even if the road-feature query is temporarily unavailable.
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Button size="sm" variant="secondary" disabled={osmLoading} onClick={refreshOsmRoads}>Refresh road data</Button>
              <a className="text-[10.5px] underline" style={{ color: 'var(--accent)' }} href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Report a map issue</a>
            </div>
          </div>
        </Panel>

        <Panel title="Road routing — OSRM">
          <div className="space-y-2 text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
            <p>Calculate a driving route on the mapped road network. Select two points on the map; the routing engine snaps them to nearby routable roads.</p>
            <div><span style={{ color: 'var(--text-faint)' }}>Start:</span> {coordinateLabel(routeStart)}</div>
            <div><span style={{ color: 'var(--text-faint)' }}>Destination:</span> {coordinateLabel(routeEnd)}</div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={beginRouteSelection}>{route ? 'Plan another route' : 'Choose route points'}</Button>
              <Button size="sm" variant="secondary" onClick={clearRoute} disabled={!routeMode && !routeStart && !routeEnd && !route}>Clear</Button>
            </div>
            {routeMode && <p style={{ color: 'var(--accent)' }}>Click once for the start point, then click again for the destination.</p>}
            {routeLoading && <p>Calculating route…</p>}
            {routeError && <p style={{ color: 'var(--risk-critical)' }}>{routeError}</p>}
            {route && (
              <div className="pt-2" style={{ borderTop: '1px solid var(--border-soft)' }}>
                <div className="font-semibold" style={{ color: 'var(--text)' }}>{(route.distanceMeters / 1000).toFixed(2)} km</div>
                <div>Estimated driving time: {Math.max(1, Math.round(route.durationSeconds / 60))} min</div>
              </div>
            )}
            <p className="text-[10px]" style={{ color: 'var(--text-faint)' }}>Routing uses the public OSRM demo service. It is rate-limited and best-effort; configure a hosted OSRM provider for production use.</p>
          </div>
        </Panel>

        {selectedOsmRoad && (
          <Panel title="Selected mapped road" right={<button onClick={() => setSelectedOsmRoadId(null)} className="text-[11px]" style={{ color: 'var(--text-faint)' }}>Close</button>}>
            <div className="space-y-1.5 text-[12px]" style={{ color: 'var(--text-dim)' }}>
              <div className="font-semibold" style={{ color: 'var(--text)' }}>{selectedOsmRoad.name}</div>
              <Row label="Road class" value={roadClassLabel(selectedOsmRoad.highway)} />
              {selectedOsmRoad.ref && <Row label="Reference" value={selectedOsmRoad.ref} />}
              {selectedOsmRoad.maxspeed && <Row label="Mapped speed limit" value={selectedOsmRoad.maxspeed} />}
              <Row label="OSM way ID" value={String(selectedOsmRoad.id)} />
              <a className="inline-block pt-1 underline" style={{ color: 'var(--accent)' }} href={`https://www.openstreetmap.org/way/${selectedOsmRoad.id}`} target="_blank" rel="noreferrer">Open this road in OpenStreetMap</a>
              <p className="text-[10.5px]" style={{ color: 'var(--text-faint)' }}>This is a mapped road feature. Underground utilities, traffic conditions and excavation history are not inferred from this road geometry.</p>
            </div>
          </Panel>
        )}

        <Panel title={`Layers — ${city.name}`}>
          <div className="space-y-1.5">
            {LAYER_LABELS.map((layer) => {
              const available = hasLayerData(layer.key, demoRoads, utilities, projects, conflicts);
              return (
                <label key={layer.key} className={`flex items-center gap-2 text-[11.5px] py-0.5 ${available ? 'cursor-pointer' : 'cursor-not-allowed'}`} style={{ color: available ? 'var(--text-dim)' : 'var(--text-faint)' }} title={available ? layer.label : 'No verified GIS/survey geometry is available for this layer.'}>
                  <input type="checkbox" checked={layers[layer.key]} onChange={() => toggle(layer.key)} disabled={!available} className="accent-[var(--u-water)]" />
                  <span>{layer.label}{!available ? ' — no verified data' : ''}</span>
                </label>
              );
            })}
          </div>
        </Panel>

        {selectedDemoRoad ? (
          <Panel title={`Demo: ${selectedDemoRoad.name}`} right={<button onClick={() => setSelectedDemoRoad(null)} className="text-[11px]" style={{ color: 'var(--text-faint)' }}>Close</button>}>
            <div className="space-y-2 text-[12px]" style={{ color: 'var(--text-dim)' }}>
              <Row label="Road type" value={selectedDemoRoad.type} />
              <Row label="Traffic estimate" value={selectedDemoRoad.traffic} />
              <Row label="Last resurfaced (simulated)" value={fmtDate(selectedDemoRoad.lastResurfaced)} />
              <Row label="Excavations (24mo)" value={String(roadHistory.length)} />
              <Row label="Active projects" value={String(roadProjects.filter((project) => project.status === 'Active').length)} />
              <Row label="Upcoming projects" value={String(roadProjects.filter((project) => project.status !== 'Active').length)} />
              <div className="flex items-center justify-between pt-1">
                <span style={{ color: 'var(--text-faint)' }}>Demo risk</span>
                <RiskBadge risk={roadConflict?.risk ?? (daysSince(selectedDemoRoad.lastResurfaced) >= 0 && daysSince(selectedDemoRoad.lastResurfaced) < 60 ? 'MODERATE' : 'LOW')} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 mt-4">
              <Button size="sm" variant="secondary" onClick={() => navigate(`/underground?road=${selectedDemoRoad.id}`)}>View Demo Underground</Button>
              <Button size="sm" variant="secondary" onClick={() => navigate(`/history?road=${selectedDemoRoad.id}`)}>View Demo History</Button>
              <Button size="sm" onClick={() => navigate(`/simulator?road=${selectedDemoRoad.id}`)}>Simulate Excavation</Button>
            </div>
          </Panel>
        ) : (
          <Panel title="Demo scenario inventory">
            <p className="text-[10.5px] mb-2" style={{ color: 'var(--text-faint)' }}>These generated road/project scenarios are not pinned to the live road network. Select one to inspect the prototype's demo records.</p>
            <div className="max-h-[28vh] overflow-y-auto space-y-1">
              {demoRoads.map((road) => (
                <button key={road.id} onClick={() => setSelectedDemoRoad(road)} className="w-full text-left px-2.5 py-2 rounded text-[11px] hover:bg-[var(--surface-2)]" style={{ color: 'var(--text)', border: '1px solid var(--border-soft)' }}>
                  <span className="block font-medium">{road.name}</span>
                  <span style={{ color: 'var(--text-faint)' }}>{road.type} · {road.lengthKm} km · demo data</span>
                </button>
              ))}
            </div>
          </Panel>
        )}
      </div>

      <div className="col-span-3 min-h-0">
        <InfraMap
          layers={layers}
          osmRoads={osmRoads}
          osmLoading={osmLoading}
          osmError={osmError}
          onSelectOsmRoad={(road: OsmRoadFeature) => setSelectedOsmRoadId(road.id)}
          routeMode={routeMode}
          onMapCoordinateClick={handleMapCoordinateClick}
          routePath={route?.geometry}
          routeStart={routeStart}
          routeEnd={routeEnd}
          height="100%"
        />
      </div>
    </div>
  );
}

function hasLayerData(
  key: keyof MapLayers,
  roads: Road[],
  utilities: UtilitySegment[],
  projects: Project[],
  conflicts: ConflictGroup[],
): boolean {
  if (key === 'roads') return true;

  const departmentByLayer: Partial<Record<keyof MapLayers, Department>> = {
    water: 'Water', electricity: 'Electricity', gas: 'Gas', sewerage: 'Sewerage', telecom: 'Telecom',
  };
  const department = departmentByLayer[key];
  if (department) {
    return utilities.some((utility) => utility.department === department && utility.dataSource === 'surveyed' && (utility.path?.length ?? 0) >= 2);
  }
  if (key === 'activeProjects') {
    return projects.some((project) => project.status === 'Active' && project.locationSource === 'surveyed' && (project.locationPath?.length ?? 0) > 0);
  }
  if (key === 'plannedProjects') {
    return projects.some((project) => (project.status === 'Planned' || project.status === 'Pending Approval') && project.locationSource === 'surveyed' && (project.locationPath?.length ?? 0) > 0);
  }
  if (key === 'conflictZones') {
    return conflicts.some((conflict) => conflict.road.geometrySource === 'surveyed' || conflict.road.geometrySource === 'openstreetmap');
  }
  if (key === 'highRisk') {
    return roads.some((road) => road.geometrySource === 'surveyed' && (road.traffic === 'High' || road.traffic === 'Very High'));
  }
  return true;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span style={{ color: 'var(--text-faint)' }}>{label}</span>
      <span className="text-right" style={{ color: 'var(--text)' }}>{value}</span>
    </div>
  );
}
