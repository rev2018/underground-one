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

export function excavationsInLastMonths(roadId: string, months: number, from = new Date()): number {
  const end = new Date(from.getFullYear(), from.getMonth(), from.getDate(), 23, 59, 59, 999);
  const targetMonth = new Date(end.getFullYear(), end.getMonth() - months, 1);
  const lastDayOfTargetMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();
  const cutoff = new Date(
    targetMonth.getFullYear(),
    targetMonth.getMonth(),
    Math.min(end.getDate(), lastDayOfTargetMonth),
  );
  return historyForRoad(roadId).filter((h) => {
    const date = new Date(`${h.date}T00:00:00`);
    return date >= cutoff && date <= end;
  }).length;
}

