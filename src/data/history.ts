import type { HistoricalExcavation } from './types';
import { getCityBundle } from './citySeed';
import { cityIdFromEntityId } from './roads';

export function historyForCity(cityId: string): HistoricalExcavation[] {
  return getCityBundle(cityId).history;
}

export function historyForRoad(roadId: string): HistoricalExcavation[] {
  const cityId = cityIdFromEntityId(roadId);
  return getCityBundle(cityId).history.filter((h) => h.roadId === roadId).sort((a, b) => a.date.localeCompare(b.date));
}

export function excavationsInLastMonths(roadId: string, months: number, from = new Date('2026-09-01')): number {
  const cutoff = new Date(from);
  cutoff.setMonth(cutoff.getMonth() - months);
  return historyForRoad(roadId).filter((h) => new Date(h.date) >= cutoff).length;
}
