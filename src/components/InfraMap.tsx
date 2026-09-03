import { MapContainer, TileLayer, Polyline, CircleMarker, Tooltip, useMap } from 'react-leaflet';
import { useEffect } from 'react';
import type { Road } from '../data/types';
import { useAppStore } from '../store/AppStore';

const UTIL_HEX: Record<string, string> = {
  Water: '#2C6CA6',
  Electricity: '#B3413A',
  Gas: '#B8862E',
  Telecom: '#B85E23',
  Sewerage: '#3E7A4C',
};

const RISK_STROKE: Record<string, string> = {
  CRITICAL: '#B3413A',
  HIGH: '#B8722E',
  MODERATE: '#A6841F',
  LOW: '#5B6773',
};

function FitOnMount({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom]);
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
  roads,
  layers,
  onSelectRoad,
  height = 460,
}: {
  roads: Road[];
  layers: MapLayers;
  onSelectRoad?: (road: Road) => void;
  height?: number | string;
}) {
  const { conflicts, projects, city } = useAppStore();
  const conflictRoadIds = new Set(conflicts.map((c) => c.roadId));
  const center: [number, number] = [city.lat, city.lng];

  return (
    <div style={{ height, overflow: 'hidden', border: '1px solid var(--border)' }}>
      <MapContainer key={city.id} center={center} zoom={city.zoom} style={{ height: '100%', width: '100%' }} zoomControl={true} attributionControl={false}>
        <FitOnMount center={center} zoom={city.zoom} />
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
          maxZoom={19}
        />

        {layers.roads &&
          roads.map((road) => {
            const isConflict = conflictRoadIds.has(road.id) && layers.conflictZones;
            const isHighRisk = layers.highRisk && (road.traffic === 'Very High' || road.traffic === 'High');
            const color = isConflict ? RISK_STROKE.CRITICAL : isHighRisk ? RISK_STROKE.HIGH : '#8A94A0';
            return (
              <Polyline
                key={road.id}
                positions={road.path}
                pathOptions={{ color, weight: isConflict ? 5 : 3, opacity: 0.95 }}
                eventHandlers={{ click: () => onSelectRoad?.(road) }}
              >
                <Tooltip sticky>
                  <div style={{ fontSize: 12 }}>
                    <strong>{road.name}</strong>
                    <br />
                    {road.type} · {road.traffic} traffic
                    {isConflict && <><br />Active conflict detected</>}
                  </div>
                </Tooltip>
              </Polyline>
            );
          })}

        {(['Water', 'Electricity', 'Gas', 'Sewerage', 'Telecom'] as const).map((dept) => {
          const key = deptLayerKey[dept];
          if (!layers[key]) return null;
          return roads.map((road) => (
            <Polyline
              key={`${dept}-${road.id}`}
              positions={road.path}
              pathOptions={{ color: UTIL_HEX[dept], weight: 2, opacity: 0.55, dashArray: '4 4' }}
            />
          ));
        })}

        {(layers.activeProjects || layers.plannedProjects) &&
          projects
            .filter((p) => (p.status === 'Active' && layers.activeProjects) || ((p.status === 'Planned' || p.status === 'Pending Approval') && layers.plannedProjects))
            .map((p) => {
              const road = roads.find((r) => r.id === p.roadId);
              if (!road) return null;
              return (
                <CircleMarker
                  key={p.id}
                  center={road.center}
                  radius={5}
                  pathOptions={{
                    color: '#3A4552',
                    fillColor: p.status === 'Active' ? '#3E7A4C' : '#A6841F',
                    fillOpacity: 0.95,
                    weight: 1,
                  }}
                >
                  <Tooltip>
                    <div style={{ fontSize: 12 }}>
                      <strong>{p.department}</strong> — {p.purpose}
                      <br />
                      {p.status} on {road.name}
                    </div>
                  </Tooltip>
                </CircleMarker>
              );
            })}
      </MapContainer>
    </div>
  );
}

export { UTIL_HEX };
