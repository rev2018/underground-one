export interface DrivingRoute {
  geometry: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
}

interface OsrmResponse {
  code?: string;
  message?: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: { coordinates: [number, number][] };
  }[];
}

const OSRM_BASE_URL = (import.meta.env.VITE_OSRM_URL || 'https://router.project-osrm.org').replace(/\/$/, '');
let lastRequestStartedAt = 0;

async function respectPublicDemoRateLimit(): Promise<void> {
  const waitMs = Math.max(0, 1100 - (Date.now() - lastRequestStartedAt));
  if (waitMs > 0) await new Promise((resolve) => window.setTimeout(resolve, waitMs));
  lastRequestStartedAt = Date.now();
}

export async function getDrivingRoute(
  start: [number, number],
  end: [number, number],
  signal?: AbortSignal,
): Promise<DrivingRoute> {
  await respectPublicDemoRateLimit();
  const coordinates = `${start[1]},${start[0]};${end[1]},${end[0]}`;
  const url = `${OSRM_BASE_URL}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Routing service returned ${response.status}.`);

  const payload = await response.json() as OsrmResponse;
  const route = payload.routes?.[0];
  if (payload.code !== 'Ok' || !route?.geometry?.coordinates?.length) {
    throw new Error(payload.message || 'No drivable route was found between those points. Try selecting points closer to roads.');
  }

  return {
    geometry: route.geometry.coordinates.map(([lng, lat]): [number, number] => [lat, lng]),
    distanceMeters: route.distance,
    durationSeconds: route.duration,
  };
}
