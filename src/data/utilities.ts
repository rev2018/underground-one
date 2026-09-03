import type { UtilitySegment } from './types';
import { getCityBundle } from './citySeed';
import { cityIdFromEntityId } from './roads';

export function utilitiesForCity(cityId: string): UtilitySegment[] {
  return getCityBundle(cityId).utilities;
}

export function utilitiesForRoad(roadId: string): UtilitySegment[] {
  const cityId = cityIdFromEntityId(roadId);
  return getCityBundle(cityId).utilities.filter((u) => u.roadId === roadId);
}
