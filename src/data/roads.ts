import type { Road } from './types';
import { getCityBundle } from './citySeed';

export function cityIdFromEntityId(id: string): string {
  const m = id.split(/-(?:ROAD|PRJ|UTL|HIST)-/);
  return m[0];
}

export function roadsForCity(cityId: string): Road[] {
  return getCityBundle(cityId).roads;
}

export function getRoad(id: string): Road | undefined {
  const cityId = cityIdFromEntityId(id);
  return getCityBundle(cityId).roads.find((r) => r.id === id);
}
