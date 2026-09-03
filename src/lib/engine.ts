import type { Department, Project, Road, RiskLevel, UtilitySegment } from '../data/types';
import { getRoad, cityIdFromEntityId } from '../data/roads';
import { utilitiesForRoad } from '../data/utilities';
import { excavationsInLastMonths, historyForRoad } from '../data/history';

const DAY = 24 * 60 * 60 * 1000;

export function toDate(s: string) {
  return new Date(s + 'T00:00:00');
}

/** Two date ranges overlap, or are within `bufferDays` of each other. */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string, bufferDays = 0) {
  const as = toDate(aStart).getTime() - bufferDays * DAY;
  const ae = toDate(aEnd).getTime() + bufferDays * DAY;
  const bs = toDate(bStart).getTime();
  const be = toDate(bEnd).getTime();
  return as <= be && bs <= ae;
}

export function daysBetween(a: string, b: string) {
  return Math.max(0, Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY));
}

export function daysSince(dateIso: string, today = new Date('2026-09-01')) {
  return Math.round((today.getTime() - toDate(dateIso).getTime()) / DAY);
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

const TEMPORAL_BUFFER_DAYS = 10; // "nearby time window" per spec

/** Groups overlapping (spatially + temporally) projects from different departments on the same road. */
export function detectConflicts(allProjects: Project[]): ConflictGroup[] {
  const groups: ConflictGroup[] = [];
  const byRoad = new Map<string, Project[]>();
  for (const p of allProjects) {
    if (p.status === 'Completed') continue;
    if (!byRoad.has(p.roadId)) byRoad.set(p.roadId, []);
    byRoad.get(p.roadId)!.push(p);
  }

  for (const [roadId, projects] of byRoad) {
    if (projects.length < 2) continue;
    // union-find style clustering by overlap
    const used = new Set<number>();
    for (let i = 0; i < projects.length; i++) {
      if (used.has(i)) continue;
      const cluster = [i];
      for (let j = i + 1; j < projects.length; j++) {
        if (used.has(j)) continue;
        const overlapsAny = cluster.some((ci) =>
          rangesOverlap(
            projects[ci].startDate,
            projects[ci].endDate,
            projects[j].startDate,
            projects[j].endDate,
            TEMPORAL_BUFFER_DAYS,
          ),
        );
        if (overlapsAny) cluster.push(j);
      }
      const clusterProjects = cluster.map((idx) => projects[idx]);
      const depts = new Set(clusterProjects.map((p) => p.department));
      if (depts.size >= 2) {
        cluster.forEach((idx) => used.add(idx));
        const road = getRoad(roadId)!;
        const windowStart = clusterProjects.reduce((min, p) => (p.startDate < min ? p.startDate : min), clusterProjects[0].startDate);
        const windowEnd = clusterProjects.reduce((max, p) => (p.endDate > max ? p.endDate : max), clusterProjects[0].endDate);
        const cost = estimateCoordination(clusterProjects, road);
        const score = computeConflictScore(road, clusterProjects);
        groups.push({
          id: `CO-${roadId}`,
          roadId,
          road,
          projects: clusterProjects,
          departments: Array.from(depts),
          windowStart,
          windowEnd,
          score: score.total,
          risk: scoreToRisk(score.total),
          savingsLakh: cost.savingsLakh,
          disruptionBefore: cost.disruptionBefore,
          disruptionAfter: cost.disruptionAfter,
          status: clusterProjects.some((p) => p.status === 'Coordinated') ? 'Coordination Approved' : 'Awaiting Coordination',
        });
      }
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
  traffic: number; // /20
  spatial: number; // /20
  temporal: number; // /20
  history: number; // /15
  resurfacing: number; // /15
  scale: number; // /10
  total: number;
}

const TRAFFIC_WEIGHT: Record<Road['traffic'], number> = {
  Low: 6,
  Moderate: 12,
  High: 17,
  'Very High': 20,
};

export function computeConflictScore(road: Road, projects: Project[]): ScoreBreakdown {
  const utilities = utilitiesForRoad(road.id);
  const depts = new Set(projects.map((p) => p.department));

  // Traffic impact (20)
  const traffic = TRAFFIC_WEIGHT[road.traffic];

  // Spatial utility conflict (20) — more nearby utility lines + overlapping departments = higher
  const nearbyUtilCount = utilities.filter((u) => depts.has(u.department)).length;
  const spatial = Math.min(20, Math.round((nearbyUtilCount / Math.max(depts.size, 1)) * 6 + (depts.size - 1) * 4));

  // Temporal conflict (20) — how tightly the project windows overlap
  let maxOverlapDays = 0;
  for (let i = 0; i < projects.length; i++) {
    for (let j = i + 1; j < projects.length; j++) {
      const s = Math.max(toDate(projects[i].startDate).getTime(), toDate(projects[j].startDate).getTime());
      const e = Math.min(toDate(projects[i].endDate).getTime(), toDate(projects[j].endDate).getTime());
      const overlap = Math.max(0, Math.round((e - s) / DAY));
      maxOverlapDays = Math.max(maxOverlapDays, overlap);
    }
  }
  const temporal = Math.min(20, 8 + maxOverlapDays * 2 + (depts.size - 2) * 2);

  // Road history (15)
  const excav14mo = excavationsInLastMonths(road.id, 14);
  const history = Math.min(15, excav14mo * 3.5);

  // Recent resurfacing (15)
  const sinceResurface = daysSince(road.lastResurfaced);
  const resurfacing = sinceResurface < 60 ? 15 : sinceResurface < 180 ? 8 : sinceResurface < 365 ? 3 : 0;

  // Excavation scale (10)
  const totalLength = projects.reduce((s, p) => s + p.lengthM, 0);
  const avgDepth = projects.reduce((s, p) => s + p.depthM, 0) / projects.length;
  const scale = Math.min(10, Math.round(totalLength / 60 + avgDepth * 1.5));

  const total = Math.round(traffic + spatial + temporal + history + resurfacing + scale);
  return { traffic, spatial, temporal, history, resurfacing, scale, total: Math.min(100, total) };
}

// ---------------------------------------------------------------------------
// COST / DISRUPTION ESTIMATION
// ---------------------------------------------------------------------------

const BASE_COST_PER_M_LAKH = 0.035; // per metre, per excavation event (demo constant)
const RESTORATION_COST_PER_M_LAKH = 0.012;
const DISRUPTION_DAYS_PER_100M = 6;

export function estimateIndependent(projects: Project[]) {
  let cost = 0;
  let disruption = 0;
  for (const p of projects) {
    cost += p.lengthM * BASE_COST_PER_M_LAKH + p.lengthM * RESTORATION_COST_PER_M_LAKH + p.depthM * 0.6;
    disruption += Math.max(3, Math.round((p.lengthM / 100) * DISRUPTION_DAYS_PER_100M + daysBetween(p.startDate, p.endDate) * 0.5));
  }
  return { cost: Math.round(cost * 10) / 10, disruptionDays: disruption, excavationEvents: projects.length, restorationCycles: projects.length };
}

export function estimateCoordinated(projects: Project[]) {
  const totalLength = Math.max(...projects.map((p) => p.lengthM)); // shared trench, longest segment governs
  const maxDepth = Math.max(...projects.map((p) => p.depthM));
  const cost =
    totalLength * BASE_COST_PER_M_LAKH * 1.3 + // slightly larger single trench
    totalLength * RESTORATION_COST_PER_M_LAKH +
    maxDepth * 0.6 +
    projects.length * 0.4; // per-department mobilization overhead
  const windowStart = projects.reduce((min, p) => (p.startDate < min ? p.startDate : min), projects[0].startDate);
  const windowEnd = projects.reduce((max, p) => (p.endDate > max ? p.endDate : max), projects[0].endDate);
  const disruption = Math.max(7, Math.round(daysBetween(windowStart, windowEnd) * 0.9 + totalLength / 100 * 3));
  return {
    cost: Math.round(cost * 10) / 10,
    disruptionDays: disruption,
    excavationEvents: 1,
    restorationCycles: 1,
    windowStart,
    windowEnd,
  };
}

export function estimateCoordination(projects: Project[], _road: Road) {
  const indep = estimateIndependent(projects);
  const coord = estimateCoordinated(projects);
  return {
    independent: indep,
    coordinated: coord,
    savingsLakh: Math.round((indep.cost - coord.cost) * 10) / 10,
    disruptionBefore: indep.disruptionDays,
    disruptionAfter: coord.disruptionDays,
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
  const road = getRoad(input.roadId)!;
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
  };

  const overlapping = cityProjects.filter(
    (p) =>
      p.roadId === input.roadId &&
      p.status !== 'Completed' &&
      p.department !== input.department &&
      rangesOverlap(p.startDate, p.endDate, input.startDate, input.endDate, TEMPORAL_BUFFER_DAYS),
  );

  const clusterProjects = [hypotheticalProject, ...overlapping];
  const score = computeConflictScore(road, clusterProjects);
  const nearbyUtilities = utilitiesForRoad(road.id);
  const resurfacedDaysAgo = daysSince(road.lastResurfaced);
  const historyCount = excavationsInLastMonths(road.id, 14);

  const independent = estimateIndependent(clusterProjects);
  const coordinated = estimateCoordinated(clusterProjects);
  const savingsLakh = Math.round((independent.cost - coordinated.cost) * 10) / 10;

  const depts = Array.from(new Set(overlapping.map((p) => p.department)));
  const recommendation =
    depts.length > 0
      ? `Coordinate with ${depts.length} department${depts.length > 1 ? 's' : ''}: ${depts.join(', ')}`
      : 'No overlapping department work detected — request can proceed independently.';

  return {
    road,
    score,
    risk: scoreToRisk(score.total),
    detectedProjects: overlapping,
    nearbyUtilities,
    resurfacedDaysAgo,
    recentlyResurfaced: resurfacedDaysAgo < 90,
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
