import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadOsmRoads } from './openStreetMap';
import { getDrivingRoute } from './osrm';

function makeSessionStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
}

function jsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  } as Response;
}

beforeEach(() => {
  vi.stubGlobal('window', { sessionStorage: makeSessionStorage(), setTimeout });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('live map data services', () => {
  it('converts Overpass road geometry into Leaflet latitude/longitude paths', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      elements: [{
        type: 'way',
        id: 12345,
        tags: { name: 'Example Road', highway: 'residential', maxspeed: '30' },
        geometry: [{ lat: 26.9, lon: 75.8 }, { lat: 26.91, lon: 75.81 }],
      }],
    }));
    vi.stubGlobal('fetch', fetchMock);

    const roads = await loadOsmRoads(26.9124, 75.7873);

    expect(roads).toHaveLength(1);
    expect(roads[0].id).toBe(12345);
    expect(roads[0].name).toBe('Example Road');
    expect(roads[0].geometry).toEqual([[26.9, 75.8], [26.91, 75.81]]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST' });
  });

  it('uses the browser-session cache for repeated city queries', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ elements: [] }));
    vi.stubGlobal('fetch', fetchMock);

    await loadOsmRoads(26.9011, 75.7011);
    await loadOsmRoads(26.9011, 75.7011);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('converts OSRM GeoJSON coordinates and route metrics', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      code: 'Ok',
      routes: [{
        distance: 2400,
        duration: 420,
        geometry: { coordinates: [[75.8, 26.9], [75.81, 26.91]] },
      }],
    }));
    vi.stubGlobal('fetch', fetchMock);

    const route = await getDrivingRoute([26.9, 75.8], [26.91, 75.81]);

    expect(route.geometry).toEqual([[26.9, 75.8], [26.91, 75.81]]);
    expect(route.distanceMeters).toBe(2400);
    expect(route.durationSeconds).toBe(420);
    expect(String(fetchMock.mock.calls[0][0])).toContain('75.8,26.9;75.81,26.91');
  });
});
