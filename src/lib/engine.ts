import type { Department, Project, Road, RiskLevel, UtilitySegment } from '../data/types';
import { getRoad, cityIdFromEntityId } from '../data/roads';
import { utilitiesForRoad } from '../data/utilities';
import { excavationsInLastMonths, historyForRoad } from '../data/history';

const DAY = 24 * 60 * 60 * 1000;

export function toDate(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(Number.NaN);
  const date = new Date(`${s}T00:00:00`);
  const normalized = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return Number.isFinite(date.getTime()) && normalized === s ? date : new Date(Number.NaN);
}

function isValidDateRange(start: string, end: string): boolean {
  const startTime = toDate(start).getTime();
  const endTime = toDate(end).getTime();
  return Number.isFinite(startTime) && Number.isFinite(endTime) && startTime <= endTime;
}

/** Inclusive calendar-day overlap with an optional planning buffer. */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string, bufferDays = 0) {
  if (!isValidDateRange(aStart, aEnd) || !isValidDateRange(bStart, bEnd)) return false;
  const buffer = (Number.isFinite(bufferDays) ? Math.max(0, bufferDays) : 0) * DAY;
  const as = toDate(aStart).getTime() - buffer;
  const ae = toDate(aEnd).getTime() + buffer;
  const bs = toDate(bStart).getTime();
  const be = toDate(bEnd).getTime();
  return as <= be && bs <= ae;
}

export function daysBetween(a: string, b: string) {
  if (!Number.isFinite(toDate(a).getTime()) || !Number.isFinite(toDate(b).getTime())) return 0;
  return Math.max(0, Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY));
}

export function daysSince(dateIso: string, today = new Date()) {
  const date = toDate(dateIso);
  if (!Number.isFinite(date.getTime())) return Number.NaN;
  const currentDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.floor((currentDay.getTime() - date.getTime()) / DAY);
}

/** True only when both projects specify valid linear road offsets and those segments intersect. */
export function spatialOverlap(a: Project, b: Project): boolean {
  if (
    !Number.isFinite(a.startOffsetM) || !Number.isFinite(a.endOffsetM) ||
    !Number.isFinite(b.startOffsetM) || !Number.isFinite(b.endOffsetM) ||
    (a.startOffsetM as number) < 0 || (b.startOffsetM as number) < 0 ||
    (a.endOffsetM as number) <= (a.startOffsetM as number) ||
    (b.endOffsetM as number) <= (b.startOffsetM as number)
  ) return false;

  return (a.startOffsetM as number) < (b.endOffsetM as number) &&
    (b.startOffsetM as number) < (a.endOffsetM as number);
}

export function spatialOverlapLengthM(a: Project, b: Project): number {
  if (!spatialOverlap(a, b)) return 0;
  return Math.max(0, Math.min(a.endOffsetM!, b.endOffsetM!) - Math.max(a.startOffsetM!, b.startOffsetM!));
}

// ---------------------------------------------------------------------------
// CONFLICT DETECTION
// ---------------------------------------------------------------------------

export interface ConflictGroup {
  id: string;
  roadId: string;
  road: Road;
  projects: Project[];
  departments: Department[];
  windowStart: string;
  windowEnd: string;
  score: number;
  risk: RiskLevel;
  savingsLakh: number;
  disruptionBefore: number;
  disruptionAfter: number;
  status: 'Awaiting Coordination' | 'Coordination Approved' | 'Rejected';
}

// Only real date overlap is considered. Segment overlap must also be known.
const TEMPORAL_BUFFER_DAYS = 0;

/** Groups cross-department projects into maximal sets where every pair overlaps in both segment and time. */
export function detectConflicts(allProjects: Project[]): ConflictGroup[] {
  const groups: ConflictGroup[] = [];
  const byRoad = new Map<string, Project[]>();
  for (const project of allProjects) {
    if (project.status === 'Completed') continue;
    const list = byRoad.get(project.roadId) ?? [];
    list.push(project);
    byRoad.set(project.roadId, list);
  }

  for (const [roadId, roadProjects] of byRoad) {
    if (roadProjects.length < 2) continue;
    const road = getRoad(roadId);
    if (!road) continue;

    const adjacency = roadProjects.map(() => new Set<number>());
    for (let i = 0; i < roadProjects.length; i++) {
      for (let j = i + 1; j < roadProjects.length; j++) {
        const a = roadProjects[i];
        const b = roadProjects[j];
        if (
          a.department !== b.department &&
          spatialOverlap(a, b) &&
          rangesOverlap(a.startDate, a.endDate, b.startDate, b.endDate, TEMPORAL_BUFFER_DAYS)
        ) {
          adjacency[i].add(j);
          adjacency[j].add(i);
        }
      }
    }

    // Bron–Kerbosch finds maximal cliques, preventing transitive false positives
    // (A overlaps B and B overlaps C does not imply A overlaps C).
    const cliques: number[][] = [];
    const bronKerbosch = (chosen: Set<number>, candidates: Set<number>, excluded: Set<number>) => {
      if (candidates.size === 0 && excluded.size === 0) {
        if (chosen.size >= 2) cliques.push(Array.from(chosen));
        return;
      }
      const pivotPool = [...candidates, ...excluded];
      const pivot = pivotPool[0];
      const branch = Array.from(candidates).filter((v) => pivot === undefined || !adjacency[pivot].has(v));
      for (const vertex of branch) {
        const neighbors = adjacency[vertex];
        bronKerbosch(
          new Set([...chosen, vertex]),
          new Set([...candidates].filter((candidate) => neighbors.has(candidate))),
          new Set([...excluded].filter((candidate) => neighbors.has(candidate))),
        );
        candidates.delete(vertex);
        excluded.add(vertex);
      }
    };
    bronKerbosch(new Set(), new Set(roadProjects.map((_, index) => index)), new Set());

    for (const clique of cliques) {
      const clusterProjects = clique.map((index) => roadProjects[index]);
      const departments = Array.from(new Set(clusterProjects.map((project) => project.department)));
      if (departments.length < 2) continue;

      const windowStart = clusterProjects.reduce((latest, project) => project.startDate > latest ? project.startDate : latest, clusterProjects[0].startDate);
      const windowEnd = clusterProjects.reduce((earliest, project) => project.endDate < earliest ? project.endDate : earliest, clusterProjects[0].endDate);
      if (windowStart > windowEnd) continue;
      const estimate = estimateCoordination(clusterProjects, road);
      const score = computeConflictScore(road, clusterProjects);
      const stableSuffix = clusterProjects.map((project) => project.id).sort().join('_');

      groups.push({
        id: `CO-${roadId}-${stableSuffix}`,
        roadId,
        road,
        projects: clusterProjects,
        departments,
        windowStart,
        windowEnd,
        score: score.total,
        risk: scoreToRisk(score.total),
        savingsLakh: estimate.savingsLakh,
        disruptionBefore: estimate.disruptionBefore,
        disruptionAfter: estimate.disruptionAfter,
        status: clusterProjects.some((project) => project.status === 'Coordinated') ? 'Coordination Approved' : 'Awaiting Coordination',
      });
    }
  }

  return groups.sort((a, b) => b.score - a.score);
}

export function scoreToRisk(score: number): RiskLevel {
  if (score >= 75) return 'CRITICAL';
  if (score >= 55) return 'HIGH';
  if (score >= 30) return 'MODERATE';
  return 'LOW';
}

// ---------------------------------------------------------------------------
// RISK / CONFLICT SCORING (0-100)
// ---------------------------------------------------------------------------

export interface ScoreBreakdown {
  traffic: number; // /15
  spatial: number; // /15
  temporal: number; // /15
  history: number; // /10
  resurfacing: number; // /10
  utilityCondition: number; // /15
  urgency: number; // /10
  scale: number; // /10
  total: number; // /100
}

const TRAFFIC_WEIGHT: Record<Road['traffic'], number> = {
  Low: 4,
  Moderate: 8,
  High: 12,
  'Very High': 15,
};
const UTILITY_CONDITION_WEIGHT: Record<UtilitySegment['condition'], number> = {
  Good: 0,
  Fair: 5,
  Poor: 10,
  Critical: 15,
};
const URGENCY_WEIGHT: Record<Project['urgency'], number> = {
  Normal: 0,
  High: 4,
  Critical: 7,
  Emergency: 10,
};

export function computeConflictScore(road: Road, projects: Project[]): ScoreBreakdown {
  const depts = new Set(projects.map((p) => p.department));

  // Traffic impact (15)
  const traffic = TRAFFIC_WEIGHT[road.traffic];

  // Spatial conflict (15) — based on the interval overlap in the supplied road-chainage model.
  let maxOverlapRatio = 0;
  for (let i = 0; i < projects.length; i++) {
    for (let j = i + 1; j < projects.length; j++) {
      const overlap = spatialOverlapLengthM(projects[i], projects[j]);
      const shorter = Math.min(projects[i].lengthM, projects[j].lengthM);
      if (shorter > 0) maxOverlapRatio = Math.max(maxOverlapRatio, overlap / shorter);
    }
  }
  const spatial = Math.min(15, Math.round(maxOverlapRatio * 9 + Math.max(0, depts.size - 1) * 3));

  // Temporal conflict (15) — how tightly the project windows overlap
  let maxOverlapDays = 0;
  for (let i = 0; i < projects.length; i++) {
    for (let j = i + 1; j < projects.length; j++) {
      const s = Math.max(toDate(projects[i].startDate).getTime(), toDate(projects[j].startDate).getTime());
      const e = Math.min(toDate(projects[i].endDate).getTime(), toDate(projects[j].endDate).getTime());
      const overlap = Math.max(0, Math.round((e - s) / DAY));
      maxOverlapDays = Math.max(maxOverlapDays, overlap);
    }
  }
  const temporal = projects.length > 1 ? Math.min(15, Math.round(3 + maxOverlapDays * 1.2 + Math.max(0, depts.size - 2) * 2)) : 0;

  // Repeated-excavation history (10)
  const excav14mo = excavationsInLastMonths(road.id, 14);
  const history = Math.min(10, excav14mo * 2);

  // Recent resurfacing (10)
  const sinceResurface = daysSince(road.lastResurfaced);
  const resurfacing = sinceResurface >= 0 && sinceResurface < 60 ? 10 : sinceResurface >= 60 && sinceResurface < 180 ? 6 : sinceResurface >= 180 && sinceResurface < 365 ? 2 : 0;

  // Worst recorded utility condition (15). In the bundled demo these condition values are simulated.
  const utilityCondition = Math.max(0, ...utilitiesForRoad(road.id).map((utility) => UTILITY_CONDITION_WEIGHT[utility.condition]));

  // Highest project urgency (10), rather than ignoring urgency entirely.
  const urgency = Math.max(0, ...projects.map((project) => URGENCY_WEIGHT[project.urgency]));

  // Excavation scale (10)
  const totalLength = projects.reduce((sum, project) => sum + Math.max(0, project.lengthM || 0), 0);
  const avgDepth = projects.length ? projects.reduce((sum, project) => sum + Math.max(0, project.depthM || 0), 0) / projects.length : 0;
  const scale = Math.min(10, Math.round(totalLength / 80 + avgDepth * 1.2));

  const total = Math.round(traffic + spatial + temporal + history + resurfacing + utilityCondition + urgency + scale);
  return { traffic, spatial, temporal, history, resurfacing, utilityCondition, urgency, scale, total: Math.min(100, total) };
}

// ---------------------------------------------------------------------------
// COST / DISRUPTION ESTIMATION
// ---------------------------------------------------------------------------

// Illustrative model assumptions only. Replace with validated municipal/cost datasets for production use.
const BASE_COST_PER_M_LAKH = 0.035;
const RESTORATION_COST_PER_M_LAKH = 0.012;
const DISRUPTION_DAYS_PER_100M = 6;

export function estimateIndependent(projects: Project[]) {
  let cost = 0;
  let disruption = 0;
  for (const project of projects) {
    const length = Math.max(0, project.lengthM || 0);
    const depth = Math.max(0, project.depthM || 0);
    cost += length * BASE_COST_PER_M_LAKH + length * RESTORATION_COST_PER_M_LAKH + depth * 0.6;
    disruption += Math.max(3, Math.round((length / 100) * DISRUPTION_DAYS_PER_100M + daysBetween(project.startDate, project.endDate) * 0.5));
  }
  return { cost: Math.round(cost * 10) / 10, disruptionDays: disruption, excavationEvents: projects.length, restorationCycles: projects.length };
}

export function estimateCoordinated(projects: Project[]) {
  if (projects.length === 0) {
    return { cost: 0, disruptionDays: 0, excavationEvents: 0, restorationCycles: 0, windowStart: '', windowEnd: '' };
  }

  const independent = estimateIndependent(projects);
  const windowStart = projects.reduce((latest, project) => project.startDate > latest ? project.startDate : latest, projects[0].startDate);
  const windowEnd = projects.reduce((earliest, project) => project.endDate < earliest ? project.endDate : earliest, projects[0].endDate);
  if (windowStart > windowEnd) return { ...independent, windowStart: '', windowEnd: '' };
  const allHaveOffsets = projects.every((project) =>
    Number.isFinite(project.startOffsetM) && Number.isFinite(project.endOffsetM) &&
    project.startOffsetM! >= 0 && project.endOffsetM! > project.startOffsetM!
  );

  // Savings are only credited to the physical segment common to every project.
  // If locations are missing or the group has no common segment, return the
  // independent estimate rather than inventing a shared trench.
  const sharedStart = allHaveOffsets ? Math.max(...projects.map((project) => project.startOffsetM!)) : 0;
  const sharedEnd = allHaveOffsets ? Math.min(...projects.map((project) => project.endOffsetM!)) : 0;
  const sharedLength = Math.max(0, sharedEnd - sharedStart);
  if (projects.length < 2 || sharedLength <= 0) {
    return { ...independent, windowStart, windowEnd };
  }

  const extraExcavations = projects.length - 1;
  const avoidedPerMetre = extraExcavations * (BASE_COST_PER_M_LAKH + RESTORATION_COST_PER_M_LAKH);
  // A modest coordination premium is retained as a model assumption.
  const coordinationPremium = BASE_COST_PER_M_LAKH * 0.2;
  const modelledSaving = Math.max(0, sharedLength * (avoidedPerMetre - coordinationPremium));
  const cost = Math.max(0, independent.cost - modelledSaving);
  const reducedDays = Math.round((sharedLength / 100) * 3);
  const disruptionDays = Math.max(0, independent.disruptionDays - reducedDays);

  return {
    cost: Math.round(cost * 10) / 10,
    disruptionDays,
    excavationEvents: 1,
    restorationCycles: 1,
    windowStart,
    windowEnd,
  };
}

export function estimateCoordination(projects: Project[], _road: Road) {
  const independent = estimateIndependent(projects);
  const coordinated = estimateCoordinated(projects);
  const savingsLakh = Math.max(0, Math.round((independent.cost - coordinated.cost) * 10) / 10);
  return {
    independent,
    coordinated,
    savingsLakh,
    disruptionBefore: independent.disruptionDays,
    disruptionAfter: Math.min(independent.disruptionDays, coordinated.disruptionDays),
  };
}

// ---------------------------------------------------------------------------
// REQUEST ANALYSIS (used by the Excavation Request workflow)
// ---------------------------------------------------------------------------

export interface RequestInput {
  department: Department;
  roadId: string;
  startDate: string;
  endDate: string;
  lengthM: number;
  depthM: number;
  startOffsetM: number;
  urgency: Project['urgency'];
}

export interface AnalysisResult {
  road: Road;
  score: ScoreBreakdown;
  risk: RiskLevel;
  detectedProjects: Project[];
  nearbyUtilities: UtilitySegment[];
  resurfacedDaysAgo: number;
  recentlyResurfaced: boolean;
  historyCount: number;
  independent: ReturnType<typeof estimateIndependent>;
  coordinated: ReturnType<typeof estimateCoordinated>;
  savingsLakh: number;
  recommendation: string;
}

export function analyzeRequest(input: RequestInput, cityProjects: Project[]): AnalysisResult {
  const road = getRoad(input.roadId);
  if (!road) throw new Error(`Unknown road: ${input.roadId}`);
  if (!isValidDateRange(input.startDate, input.endDate)) throw new Error('Invalid project date range.');
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (input.startDate < todayIso && input.urgency !== 'Emergency') throw new Error('Start date cannot be in the past unless the request is an emergency.');
  if (!Number.isFinite(input.lengthM) || input.lengthM <= 0) throw new Error('Excavation length must be a positive number.');
  if (!Number.isFinite(input.depthM) || input.depthM <= 0) throw new Error('Excavation depth must be a positive number.');
  if (!Number.isFinite(input.startOffsetM) || input.startOffsetM < 0 || input.startOffsetM + input.lengthM > road.lengthKm * 1000) throw new Error('Excavation segment must fit within the selected road length.');
  const cityId = cityIdFromEntityId(input.roadId);
  const hypotheticalProject: Project = {
    id: 'DRAFT',
    cityId,
    roadId: input.roadId,
    department: input.department,
    purpose: 'New Installation',
    startDate: input.startDate,
    endDate: input.endDate,
    lengthM: input.lengthM,
    depthM: input.depthM,
    urgency: input.urgency,
    contractor: 'TBD',
    description: '',
    status: 'Pending Approval',
    estimatedCostLakh: 0,
    startOffsetM: input.startOffsetM,
    endOffsetM: input.startOffsetM + input.lengthM,
    locationSource: 'simulated',
  };

  const overlapping = cityProjects.filter(
    (p) =>
      p.roadId === input.roadId &&
      p.status !== 'Completed' &&
      p.department !== input.department &&
      spatialOverlap(p, hypotheticalProject) &&
      rangesOverlap(p.startDate, p.endDate, input.startDate, input.endDate, TEMPORAL_BUFFER_DAYS),
  );

  const clusterProjects = [hypotheticalProject, ...overlapping];
  const score = computeConflictScore(road, clusterProjects);
  const nearbyUtilities = utilitiesForRoad(road.id);
  const resurfacedDaysAgo = daysSince(road.lastResurfaced);
  const historyCount = excavationsInLastMonths(road.id, 14);

  const independent = estimateIndependent(clusterProjects);
  const coordinated = estimateCoordinated(clusterProjects);
  const savingsLakh = Math.max(0, Math.round((independent.cost - coordinated.cost) * 10) / 10);

  const depts = Array.from(new Set(overlapping.map((p) => p.department)));
  const recommendation =
    depts.length > 0
      ? `Coordinate with ${depts.length} department${depts.length > 1 ? 's' : ''}: ${depts.join(', ')}`
      : 'No overlapping demo projects were detected in this model. This is not utility clearance or approval to excavate.';

  return {
    road,
    score,
    risk: scoreToRisk(score.total),
    detectedProjects: overlapping,
    nearbyUtilities,
    resurfacedDaysAgo,
    recentlyResurfaced: resurfacedDaysAgo >= 0 && resurfacedDaysAgo < 90,
    historyCount,
    independent,
    coordinated,
    savingsLakh,
    recommendation,
  };
}

export function historicalExcavationCount(roadId: string) {
  return historyForRoad(roadId).length;
}
