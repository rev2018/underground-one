import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { useEffect, useMemo } from 'react';
import { useAppStore } from '../store/AppStore';
import { utilitiesForCity } from '../data/utilities';
import type { OsmRoadFeature } from '../lib/openStreetMap';

const UTIL_HEX: Record<string, string> = {
  Water: '#2C6CA6',
  Electricity: '#B3413A',
  Gas: '#B8862E',
  Telecom: '#B85E23',
  Sewerage: '#3E7A4C',
};

const OSM_TILE_URL = import.meta.env.VITE_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const OSM_ROAD_WEIGHT: Record<string, number> = {
  motorway: 5, trunk: 4.5, primary: 4, secondary: 3.5,
  tertiary: 3, unclassified: 2.7, residential: 2.4,
  living_street: 2.2, service: 1.8, pedestrian: 1.8,
};

function FitOnMount({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom]);
  return null;
}

function MapClickHandler({
  enabled,
  onPick,
}: {
  enabled: boolean;
  onPick?: (position: [number, number]) => void;
}) {
  useMapEvents({
    click(event) {
      if (enabled && onPick) onPick([event.latlng.lat, event.latlng.lng]);
    },
  });
  return null;
}

export interface MapLayers {
  roads: boolean;
  water: boolean;
  electricity: boolean;
  gas: boolean;
  sewerage: boolean;
  telecom: boolean;
  activeProjects: boolean;
  plannedProjects: boolean;
  conflictZones: boolean;
  highRisk: boolean;
}

export const DEFAULT_LAYERS: MapLayers = {
  roads: true,
  water: false,
  electricity: false,
  gas: false,
  sewerage: false,
  telecom: false,
  activeProjects: true,
  plannedProjects: true,
  conflictZones: true,
  highRisk: true,
};

const deptLayerKey: Record<string, keyof MapLayers> = {
  Water: 'water',
  Electricity: 'electricity',
  Gas: 'gas',
  Sewerage: 'sewerage',
  Telecom: 'telecom',
};

export default function InfraMap({
  osmRoads = [],
  osmLoading = false,
  osmError,
  layers,
  onSelectOsmRoad,
  height = 460,
  routeMode = false,
  onMapCoordinateClick,
  routePath,
  routeStart,
  routeEnd,
}: {
  osmRoads?: OsmRoadFeature[];
  osmLoading?: boolean;
  osmError?: string | null;
  layers: MapLayers;
  onSelectOsmRoad?: (road: OsmRoadFeature) => void;
  height?: number | string;
  routeMode?: boolean;
  onMapCoordinateClick?: (position: [number, number]) => void;
  routePath?: [number, number][];
  routeStart?: [number, number] | null;
  routeEnd?: [number, number] | null;
}) {
  const { city, projects } = useAppStore();
  const center = useMemo<[number, number]>(() => [city.lat, city.lng], [city.lat, city.lng]);
  const utilities = useMemo(() => utilitiesForCity(city.id), [city.id]);

  const verifiedUtilities = utilities.filter((utility) =>
    utility.dataSource === 'surveyed' && utility.path && utility.path.length >= 2 && layers[deptLayerKey[utility.department]]
  );
  const verifiedProjects = projects.filter((project) =>
    project.locationSource === 'surveyed' && project.locationPath && project.locationPath.length > 0 &&
    ((project.status === 'Active' && layers.activeProjects) ||
      ((project.status === 'Planned' || project.status === 'Pending Approval') && layers.plannedProjects))
  );

  return (
    <div className="relative overflow-hidden" style={{ height, border: '1px solid var(--border)' }}>
      <MapContainer key={city.id} center={center} zoom={city.zoom} style={{ height: '100%', width: '100%' }} zoomControl attributionControl>
        <FitOnMount center={center} zoom={city.zoom} />
        <MapClickHandler enabled={routeMode} onPick={onMapCoordinateClick} />

        {layers.roads && (
          <>
            <TileLayer
              url={OSM_TILE_URL}
              attribution={'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'}
              maxZoom={19}
            />
            {osmRoads.map((road) => (
              <Polyline
                key={road.id}
                positions={road.geometry}
                pathOptions={{
                  color: '#285D8F',
                  weight: OSM_ROAD_WEIGHT[road.highway] ?? 2.2,
                  opacity: 0.68,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
                eventHandlers={{ click: () => onSelectOsmRoad?.(road) }}
              >
                <Tooltip sticky>
                  <div style={{ fontSize: 12 }}>
                    <strong>{road.name}</strong><br />
                    {road.highway.replaceAll('_', ' ')} · OpenStreetMap way {road.id}
                  </div>
                </Tooltip>
              </Polyline>
            ))}
          </>
        )}

        {verifiedUtilities.map((utility) => (
          <Polyline
            key={utility.id}
            positions={utility.path!}
            pathOptions={{ color: UTIL_HEX[utility.department], weight: 3, opacity: 0.9, dashArray: '5 5' }}
          >
            <Tooltip sticky>{utility.department} — surveyed alignment</Tooltip>
          </Polyline>
        ))}

        {verifiedProjects.map((project) => (
          <CircleMarker
            key={project.id}
            center={project.locationPath![0]}
            radius={6}
            pathOptions={{ color: '#3A4552', fillColor: project.status === 'Active' ? '#3E7A4C' : '#A6841F', fillOpacity: 0.95, weight: 1 }}
          >
            <Tooltip>
              <div style={{ fontSize: 12 }}>
                <strong>{project.department}</strong> — {project.purpose}<br />
                {project.status}
              </div>
            </Tooltip>
          </CircleMarker>
        ))}

        {routePath && routePath.length >= 2 && (
          <Polyline positions={routePath} pathOptions={{ color: '#E4572E', weight: 6, opacity: 0.92 }} />
        )}
        {routeStart && (
          <CircleMarker center={routeStart} radius={7} pathOptions={{ color: '#FFFFFF', weight: 2, fillColor: '#16834A', fillOpacity: 1 }}>
            <Tooltip>Route start</Tooltip>
          </CircleMarker>
        )}
        {routeEnd && (
          <CircleMarker center={routeEnd} radius={7} pathOptions={{ color: '#FFFFFF', weight: 2, fillColor: '#C13D3D', fillOpacity: 1 }}>
            <Tooltip>Route destination</Tooltip>
          </CircleMarker>
        )}
      </MapContainer>

      {routeMode && (
        <div className="absolute top-3 left-3 z-[500] rounded px-3 py-2 text-xs shadow" style={{ background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)' }}>
          Click the map to choose {routeStart ? 'the destination' : 'a starting point'}.
        </div>
      )}

      <div className="absolute left-2 bottom-2 z-[500] pointer-events-none">
        <div className="inline-block max-w-2xl rounded px-2.5 py-2 text-[10.5px] shadow" style={{ background: 'var(--surface)', color: 'var(--text-dim)', border: '1px solid var(--border)', opacity: 0.96 }}>
          Live street map and mapped road geometry: OpenStreetMap. Utility and excavation overlays appear only when independently surveyed geometry exists.
        </div>
      </div>
      <div className="absolute right-2 top-2 z-[500] pointer-events-none rounded px-2 py-1 text-[10px] shadow" style={{ background: 'var(--surface)', color: 'var(--text-dim)', border: '1px solid var(--border)', opacity: 0.96 }}>
        {osmLoading ? 'Loading road geometry…' : osmError ? 'Road query unavailable · live basemap remains active' : `${osmRoads.length.toLocaleString()} mapped road features loaded`}
      </div>
    </div>
  );
}

export { UTIL_HEX };
