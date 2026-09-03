import type { Project } from './types';
import { getCityBundle } from './citySeed';
import { cityIdFromEntityId } from './roads';

export function projectsForCity(cityId: string): Project[] {
  return getCityBundle(cityId).projects;
}

export function projectsForRoad(roadId: string): Project[] {
  const cityId = cityIdFromEntityId(roadId);
  return getCityBundle(cityId).projects.filter((p) => p.roadId === roadId);
}

let userSeq = 1;
export function nextProjectId(cityId: string): string {
  return `${cityId}-PRJ-USR-${String(userSeq++).padStart(3, '0')}`;
}
