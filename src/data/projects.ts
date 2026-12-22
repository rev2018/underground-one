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
export function nextProjectId(cityId: string, existingProjects: Project[] = []): string {
  const pattern = new RegExp(`^${cityId}-PRJ-USR-(\\d+)$`);
  const highest = existingProjects.reduce((max, project) => {
    const match = project.id.match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  userSeq = Math.max(userSeq, highest + 1);
  return `${cityId}-PRJ-USR-${String(userSeq++).padStart(3, '0')}`;
}
