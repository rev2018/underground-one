export interface OsmRoadFeature {
  id: number;
  name: string;
  highway: string;
  ref?: string;
  maxspeed?: string;
  oneway?: string;
  geometry: [number, number][];
}

interface OverpassElement {
  type?: string;
  id?: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

interface OverpassResponse {
  elements?: OverpassElement[];
  remark?: string;
}

const OVERPASS_ENDPOINT = import.meta.env.VITE_OVERPASS_URL
  || 'https://overpass.private.coffee/api/interpreter';
const CACHE_PREFIX = 'underground-one:osm-road-cache:v1:';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const memoryCache = new Map<string, OsmRoadFeature[]>();

const ROAD_CLASSES = [
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified',
  'residential', 'living_street', 'service', 'pedestrian', 'motorway_link',
  'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
];

function makeCacheKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)}:${lng.toFixed(3)}`;
}

function makeBoundingBox(lat: number, lng: number, halfExtentKm: number): [number, number, number, number] {
  const latDelta = halfExtentKm / 111.32;
  const longitudeScale = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const lngDelta = halfExtentKm / (111.32 * longitudeScale);
  return [lat - latDelta, lng - lngDelta, lat + latDelta, lng + lngDelta];
}

function readCache(key: string): OsmRoadFeature[] | null {
  const inMemory = memoryCache.get(key);
  if (inMemory) return inMemory;

  try {
    const raw = window.sessionStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; roads: OsmRoadFeature[] };
    if (!parsed || Date.now() - parsed.savedAt > CACHE_TTL_MS || !Array.isArray(parsed.roads)) {
      window.sessionStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return null;
    }
    memoryCache.set(key, parsed.roads);
    return parsed.roads;
  } catch {
    return null;
  }
}

function writeCache(key: string, roads: OsmRoadFeature[]): void {
  memoryCache.set(key, roads);
  try {
    window.sessionStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify({ savedAt: Date.now(), roads }));
  } catch {
    // Storage can be unavailable or full; the in-memory cache still works for this page session.
  }
}

export async function loadOsmRoads(
  lat: number,
  lng: number,
  signal?: AbortSignal,
  forceRefresh = false,
): Promise<OsmRoadFeature[]> {
  const cacheKey = makeCacheKey(lat, lng);
  if (!forceRefresh) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const [south, west, north, east] = makeBoundingBox(lat, lng, 4.5);
  const classes = ROAD_CLASSES.join('|');
  const query = `[out:json][timeout:25];way["highway"~"^(${classes})$"]["name"](${south},${west},${north},${east});out tags geom;`;
  const response = await fetch(OVERPASS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: new URLSearchParams({ data: query }).toString(),
    signal,
  });

  if (!response.ok) {
    throw new Error(`OpenStreetMap road query failed (${response.status}). Please try again later.`);
  }

  const payload = await response.json() as OverpassResponse;
  if (payload.remark) {
    throw new Error(`OpenStreetMap road query was incomplete: ${payload.remark}`);
  }

  const roads = (payload.elements ?? [])
    .filter((element) => element.type === 'way' && typeof element.id === 'number')
    .map((element): OsmRoadFeature | null => {
      const tags = element.tags ?? {};
      const geometry = (element.geometry ?? [])
        .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lon))
        .map((point): [number, number] => [point.lat, point.lon]);
      if (geometry.length < 2 || !tags.name || !tags.highway) return null;
      return {
        id: element.id!,
        name: tags.name,
        highway: tags.highway,
        ...(tags.ref ? { ref: tags.ref } : {}),
        ...(tags.maxspeed ? { maxspeed: tags.maxspeed } : {}),
        ...(tags.oneway ? { oneway: tags.oneway } : {}),
        geometry,
      };
    })
    .filter((road): road is OsmRoadFeature => road !== null);

  writeCache(cacheKey, roads);
  return roads;
}

export function roadClassLabel(highway: string): string {
  const labels: Record<string, string> = {
    motorway: 'Motorway', motorway_link: 'Motorway link',
    trunk: 'Trunk road', trunk_link: 'Trunk road link',
    primary: 'Primary road', primary_link: 'Primary road link',
    secondary: 'Secondary road', secondary_link: 'Secondary road link',
    tertiary: 'Tertiary road', tertiary_link: 'Tertiary road link',
    unclassified: 'Unclassified road', residential: 'Residential street',
    living_street: 'Living street', service: 'Service road', pedestrian: 'Pedestrian street',
  };
  return labels[highway] ?? highway.replaceAll('_', ' ');
}
