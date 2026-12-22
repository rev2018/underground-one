import type {
  Road,
  UtilitySegment,
  Project,
  HistoricalExcavation,
  Department,
  Purpose,
  RiskLevel,
} from './types';
import { DEPARTMENTS } from './types';
import { getCity } from './cities';

// ---------------------------------------------------------------------------
// Deterministic seeded RNG, keyed per city so every city gets a stable but
// distinct dataset across reloads.
// ---------------------------------------------------------------------------

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: T[], r: () => number): T {
  return arr[Math.floor(r() * arr.length)];
}
function randInt(min: number, max: number, r: () => number): number {
  return Math.floor(r() * (max - min + 1)) + min;
}

function localMidnight(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const TODAY = localMidnight();
const SCENARIO_ANCHOR = new Date(2026, 8, 1);

function daysAgo(n: number): string {
  const d = new Date(TODAY);
  d.setDate(d.getDate() - n);
  return localDateString(d);
}
function daysFromNow(n: number): string {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + n);
  return localDateString(d);
}

/** Preserve the demo scenario's relative schedule without retaining September 2026 dates. */
function scenarioDate(dateIso: string, status: Project['status'], isStart: boolean): string {
  if (status === 'Active') return isStart ? daysAgo(1) : daysFromNow(3);
  const [year, month, day] = dateIso.split('-').map(Number);
  const scenarioDateValue = new Date(year, month - 1, day);
  const offset = Math.round((scenarioDateValue.getTime() - SCENARIO_ANCHOR.getTime()) / 86400000);
  return daysFromNow(Math.max(2, offset));
}


// ---------------------------------------------------------------------------
// Shared reference pools
// ---------------------------------------------------------------------------

const ROAD_TYPES: Road['type'][] = ['Major Arterial', 'Arterial', 'Collector', 'Local Road'];
const TRAFFIC: Road['traffic'][] = ['Low', 'Moderate', 'High', 'Very High'];
const ZONE_SUFFIXES = ['Central Zone', 'Riverside Zone', 'Industrial Zone', 'North Residential Zone', 'Old City Zone'];
const NAME_POOL = [
  'Station Road', 'College Road', 'Ring Road', 'Bazaar Road', 'Civil Lines Road',
  'Court Road', 'Hospital Road', 'Textile Mill Road', 'Bus Stand Road', 'Fort Road',
  'Lake Road', 'Canal Road', 'Sector Link Road', 'Market Road', 'Junction Road',
  'Temple Road', 'Cantt Road', 'Airport Road', 'University Road', 'Industrial Area Road',
  'Bypass Road', 'Greenbelt Avenue', 'Old Bus Depot Road', 'Sabzi Mandi Road', 'Collectorate Road',
];
const CONTRACTORS = [
  'Bhardwaj Infra Pvt. Ltd.', 'Shakti Engineering Works', 'Metro Civil Contractors',
  'Sunrise Pipeline Co.', 'Vardhan Construction', 'Nagar Nirman Associates',
  'Marudhar Builders', 'Aravalli Infraprojects',
];
const OWNERS: Record<Department, string> = {
  Water: 'Municipal Water Supply Board',
  Electricity: 'State Electricity Distribution Co.',
  Gas: 'City Gas Distribution Ltd.',
  Sewerage: 'Sewerage & Drainage Board',
  Telecom: 'Telecom Infrastructure Consortium',
};
const CONDITIONS: UtilitySegment['condition'][] = ['Good', 'Fair', 'Poor', 'Critical'];
const RISKS: RiskLevel[] = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'];
const PURPOSES: Purpose[] = ['New Installation', 'Repair', 'Replacement', 'Maintenance'];

function depthFor(dept: Department, r: () => number): number {
  const ranges: Record<Department, [number, number]> = {
    Electricity: [0.8, 1.6],
    Telecom: [1.0, 1.8],
    Gas: [1.2, 2.2],
    Water: [1.5, 2.6],
    Sewerage: [2.0, 3.5],
  };
  const [a, b] = ranges[dept];
  return Math.round((a + r() * (b - a)) * 10) / 10;
}

// ---------------------------------------------------------------------------
// Per-city hero scenario scripts — gives each city a distinct demo narrative.
// Each returns the extra hand-crafted roads/projects/history layered on top
// of the procedurally generated base network for that city.
// ---------------------------------------------------------------------------

interface HeroBundle {
  roads: Road[];
  projects: Project[];
  history: HistoricalExcavation[];
}

function heroRoad(cityId: string, num: number, name: string, opts: Partial<Road>, center: [number, number]): Road {
  const half = 0.012;
  const angle = (hashString(cityId + num) % 180) * (Math.PI / 180);
  const dx = Math.cos(angle) * half;
  const dy = Math.sin(angle) * half;
  const path: [number, number][] = [[center[0] - dx, center[1] - dy], center, [center[0] + dx, center[1] + dy]];
  return {
    id: `${cityId}-ROAD-${num}`,
    cityId,
    name: `${name} (Road ${num})`,
    zone: opts.zone ?? 'Central Zone',
    type: opts.type ?? 'Major Arterial',
    traffic: opts.traffic ?? 'Very High',
    lengthKm: opts.lengthKm ?? 2.2,
    lastResurfaced: opts.lastResurfaced ?? daysAgo(200),
    path,
    center,
    geometrySource: 'simulated',
  };
}

function heroProject(
  cityId: string, seq: { n: number }, roadId: string, department: Department, purpose: Purpose,
  startDate: string, endDate: string, lengthM: number, depthM: number, status: Project['status'],
  contractor: string, description: string, costLakh: number,
): Project {
  return {
    id: `${cityId}-PRJ-${String(seq.n++).padStart(4, '0')}`,
    cityId,
    roadId,
    department,
    purpose,
    startDate: scenarioDate(startDate, status, true),
    endDate: scenarioDate(endDate, status, false),
    lengthM,
    depthM,
    urgency: status === 'Active' ? 'High' : 'Normal',
    contractor,
    description,
    status,
    estimatedCostLakh: costLakh,
    startOffsetM: 50,
    endOffsetM: 50 + lengthM,
    locationSource: 'simulated',
  };
}

function heroHistory(cityId: string, seq: { n: number }, roadId: string, department: Department, date: string, purpose: Purpose, lengthM: number): HistoricalExcavation {
  return { id: `${cityId}-HIST-${String(seq.n++).padStart(3, '0')}`, cityId, roadId, department, date, purpose, lengthM };
}

function buildHero(cityId: string): HeroBundle {
  const seq = { n: 1 };
  const city = getCity(cityId);
  const lat = city.lat;
  const lng = city.lng;

  switch (cityId) {
    case 'jaipur': {
      const r42 = heroRoad(cityId, 42, 'Ashoka Marg', { traffic: 'Very High', type: 'Major Arterial', lengthKm: 2.4, lastResurfaced: daysAgo(210) }, [lat + 0.006, lng + 0.004]);
      const r17 = heroRoad(cityId, 17, 'Lakeview Road', { traffic: 'High', type: 'Arterial', lengthKm: 1.6, lastResurfaced: daysAgo(15) }, [lat - 0.008, lng + 0.011]);
      const r31 = heroRoad(cityId, 31, 'Industrial Bypass', { traffic: 'Very High', type: 'Major Arterial', lengthKm: 3.1, lastResurfaced: daysAgo(430) }, [lat + 0.013, lng - 0.014]);
      const projects = [
        heroProject(cityId, seq, r42.id, 'Water', 'Repair', '2026-09-12', '2026-09-20', 140, 1.8, 'Pending Approval', 'Sunrise Pipeline Co.', 'Trunk main leak repair near Ashoka Marg junction.', 5.2),
        heroProject(cityId, seq, r42.id, 'Electricity', 'Replacement', '2026-09-15', '2026-09-18', 90, 1.1, 'Planned', 'Shakti Engineering Works', 'Underground HT cable replacement.', 4.1),
        heroProject(cityId, seq, r42.id, 'Gas', 'New Installation', '2026-09-18', '2026-09-21', 70, 1.6, 'Planned', 'Metro Civil Contractors', 'New PNG distribution line extension.', 3.9),
        heroProject(cityId, seq, r42.id, 'Telecom', 'New Installation', '2026-09-18', '2026-09-25', 100, 1.3, 'Planned', 'Nagar Nirman Associates', 'Fibre-optic duct laying for broadband expansion.', 3.2),
        heroProject(cityId, seq, r17.id, 'Water', 'Repair', '2026-09-05', '2026-09-09', 60, 1.7, 'Pending Approval', 'Bhardwaj Infra Pvt. Ltd.', 'Leakage repair near Lakeview junction.', 2.3),
        heroProject(cityId, seq, r31.id, 'Gas', 'Maintenance', '2026-09-10', '2026-09-14', 55, 1.9, 'Active', 'Metro Civil Contractors', 'Scheduled valve maintenance on industrial gas trunk.', 2.8),
        heroProject(cityId, seq, r31.id, 'Electricity', 'Repair', '2026-09-11', '2026-09-13', 40, 1.0, 'Active', 'Shakti Engineering Works', 'Fault repair on 11kV feeder cable.', 1.9),
      ];
      const history = [
        heroHistory(cityId, seq, r42.id, 'Water', '2025-01-14', 'Repair', 120),
        heroHistory(cityId, seq, r42.id, 'Telecom', '2025-03-22', 'New Installation', 80),
        heroHistory(cityId, seq, r42.id, 'Electricity', '2025-06-09', 'Replacement', 150),
        heroHistory(cityId, seq, r42.id, 'Water', '2026-02-18', 'Repair', 60),
        heroHistory(cityId, seq, r31.id, 'Gas', '2025-05-11', 'Maintenance', 45),
        heroHistory(cityId, seq, r31.id, 'Electricity', '2025-11-03', 'Repair', 55),
      ];
      return { roads: [r42, r17, r31], projects, history };
    }
    case 'jodhpur': {
      const r8 = heroRoad(cityId, 8, 'Umaid Bhawan Corridor', { traffic: 'Very High', type: 'Major Arterial', lengthKm: 2.1, lastResurfaced: daysAgo(260) }, [lat + 0.005, lng - 0.006]);
      const projects = [
        heroProject(cityId, seq, r8.id, 'Water', 'Replacement', '2026-09-08', '2026-09-16', 130, 2.0, 'Pending Approval', 'Marudhar Builders', 'Aging trunk main replacement along the corridor.', 4.6),
        heroProject(cityId, seq, r8.id, 'Sewerage', 'Repair', '2026-09-10', '2026-09-14', 75, 2.6, 'Planned', 'Aravalli Infraprojects', 'Sewer line repair near market junction.', 3.1),
        heroProject(cityId, seq, r8.id, 'Telecom', 'New Installation', '2026-09-12', '2026-09-17', 90, 1.2, 'Planned', 'Nagar Nirman Associates', 'Fibre backbone extension.', 2.4),
      ];
      const history = [
        heroHistory(cityId, seq, r8.id, 'Water', '2025-04-02', 'Repair', 90),
        heroHistory(cityId, seq, r8.id, 'Electricity', '2025-09-19', 'Replacement', 60),
      ];
      return { roads: [r8], projects, history };
    }
    case 'udaipur': {
      const r5 = heroRoad(cityId, 5, 'Lake Palace Road', { traffic: 'Very High', type: 'Major Arterial', lengthKm: 1.8, lastResurfaced: daysAgo(320) }, [lat - 0.006, lng + 0.007]);
      const projects = [
        heroProject(cityId, seq, r5.id, 'Electricity', 'Repair', '2026-09-14', '2026-09-19', 110, 1.3, 'Pending Approval', 'Shakti Engineering Works', 'High-impact excavation for fault-damaged HT line near the lakefront.', 5.8),
        heroProject(cityId, seq, r5.id, 'Water', 'Maintenance', '2026-09-16', '2026-09-20', 65, 1.8, 'Planned', 'Bhardwaj Infra Pvt. Ltd.', 'Valve chamber maintenance.', 2.1),
      ];
      const history = [
        heroHistory(cityId, seq, r5.id, 'Electricity', '2025-07-12', 'Repair', 70),
        heroHistory(cityId, seq, r5.id, 'Water', '2025-12-05', 'Maintenance', 40),
        heroHistory(cityId, seq, r5.id, 'Telecom', '2026-04-01', 'New Installation', 55),
      ];
      return { roads: [r5], projects, history };
    }
    case 'kota': {
      const r12 = heroRoad(cityId, 12, 'Coaching Hub Road', { traffic: 'High', type: 'Arterial', lengthKm: 1.4, lastResurfaced: daysAgo(18) }, [lat + 0.004, lng - 0.005]);
      const projects = [
        heroProject(cityId, seq, r12.id, 'Water', 'Repair', '2026-09-07', '2026-09-11', 55, 1.6, 'Pending Approval', 'Marudhar Builders', 'Leak repair requested only 18 days after resurfacing.', 2.0),
      ];
      const history = [heroHistory(cityId, seq, r12.id, 'Water', '2025-10-08', 'Repair', 50)];
      return { roads: [r12], projects, history };
    }
    case 'ajmer': {
      const r9 = heroRoad(cityId, 9, 'Dargah Bazaar Road', { traffic: 'High', type: 'Collector', lengthKm: 1.0, lastResurfaced: daysAgo(540) }, [lat - 0.005, lng + 0.005]);
      const history = [
        heroHistory(cityId, seq, r9.id, 'Water', '2025-01-20', 'Repair', 60),
        heroHistory(cityId, seq, r9.id, 'Telecom', '2025-05-14', 'New Installation', 45),
        heroHistory(cityId, seq, r9.id, 'Electricity', '2025-09-02', 'Replacement', 70),
        heroHistory(cityId, seq, r9.id, 'Water', '2026-01-30', 'Repair', 35),
        heroHistory(cityId, seq, r9.id, 'Gas', '2026-05-19', 'Maintenance', 30),
      ];
      const projects = [
        heroProject(cityId, seq, r9.id, 'Water', 'Repair', '2026-09-09', '2026-09-13', 50, 1.7, 'Pending Approval', 'Aravalli Infraprojects', 'Recurring leak on a road excavated 5 times in 20 months.', 1.9),
      ];
      return { roads: [r9], projects, history };
    }
    case 'bikaner': {
      const r6 = heroRoad(cityId, 6, 'Junagarh Fort Road', { traffic: 'Very High', type: 'Major Arterial', lengthKm: 2.0, lastResurfaced: daysAgo(380) }, [lat + 0.006, lng + 0.006]);
      const projects = [
        heroProject(cityId, seq, r6.id, 'Gas', 'New Installation', '2026-09-13', '2026-09-19', 85, 2.0, 'Pending Approval', 'Metro Civil Contractors', 'New PNG line proposed directly above four existing utility corridors.', 3.6),
      ];
      const history = [heroHistory(cityId, seq, r6.id, 'Electricity', '2025-08-11', 'Repair', 65)];
      return { roads: [r6], projects, history };
    }
    default: {
      // Generic but still seeded/interesting scenario for remaining cities.
      const r = mulberry32(hashString(cityId + 'hero'));
      const num = randInt(2, 60, r);
      const name = pick(NAME_POOL, r);
      const road = heroRoad(cityId, num, name, { traffic: 'Very High', type: 'Major Arterial' }, [lat + (r() - 0.5) * 0.015, lng + (r() - 0.5) * 0.015]);
      const depts = [...DEPARTMENTS].sort(() => r() - 0.5).slice(0, 3);
      const projects = depts.map((d, i) =>
        heroProject(cityId, seq, road.id, d, pick(PURPOSES, r), daysFromNow(randInt(5, 12, r)), daysFromNow(randInt(13, 22, r)), randInt(50, 150, r), Math.round((0.9 + r() * 1.8) * 10) / 10, i === 0 ? 'Pending Approval' : 'Planned', pick(CONTRACTORS, r), `${d} works on ${name}.`, Math.round((1.5 + r() * 4) * 10) / 10),
      );
      const history = [
        heroHistory(cityId, seq, road.id, pick(DEPARTMENTS, r), daysAgo(randInt(200, 500, r)), pick(PURPOSES, r), randInt(40, 130, r)),
        heroHistory(cityId, seq, road.id, pick(DEPARTMENTS, r), daysAgo(randInt(50, 190, r)), pick(PURPOSES, r), randInt(40, 130, r)),
      ];
      return { roads: [road], projects, history };
    }
  }
}

// ---------------------------------------------------------------------------
// Full per-city bundle: hero scenario + procedurally generated base network.
// ---------------------------------------------------------------------------

export interface CityBundle {
  roads: Road[];
  utilities: UtilitySegment[];
  projects: Project[];
  history: HistoricalExcavation[];
}

const cache = new Map<string, CityBundle>();

export function getCityBundle(cityId: string): CityBundle {
  if (cache.has(cityId)) return cache.get(cityId)!;

  const city = getCity(cityId);
  const r = mulberry32(hashString(cityId));
  const hero = buildHero(cityId);
  const usedNums = new Set(hero.roads.map((rd) => Number(rd.id.split('-').pop())));

  // Base procedural roads (fills the map out beyond the hero scenario)
  const baseRoads: Road[] = [];
  const baseCount = 9;
  for (let i = 0; i < baseCount; i++) {
    let num = randInt(1, 80, r);
    while (usedNums.has(num)) num = randInt(1, 80, r);
    usedNums.add(num);
    const name = pick(NAME_POOL, r);
    const angle = r() * Math.PI * 2;
    const dist = 0.006 + r() * 0.02;
    const center: [number, number] = [city.lat + Math.sin(angle) * dist, city.lng + Math.cos(angle) * dist];
    const half = (0.5 + r() * 2) / 111;
    const a2 = r() * Math.PI;
    const dx = Math.cos(a2) * half;
    const dy = Math.sin(a2) * half;
    baseRoads.push({
      id: `${cityId}-ROAD-${num}`,
      cityId,
      name: `${name} (Road ${num})`,
      zone: `${pick(ZONE_SUFFIXES, r)}`,
      type: pick(ROAD_TYPES, r),
      traffic: pick(TRAFFIC, r),
      lengthKm: Math.round((0.5 + r() * 3.5) * 10) / 10,
      lastResurfaced: daysAgo(randInt(15, 900, r)),
      path: [[center[0] - dx, center[1] - dy], center, [center[0] + dx, center[1] + dy]],
      center,
      geometrySource: 'simulated',
    });
  }

  const roads = [...hero.roads, ...baseRoads];

  // Utilities beneath every road (hero roads + major roads get all 5 departments)
  let utilSeq = 1;
  const utilities: UtilitySegment[] = [];
  for (const road of roads) {
    const isHero = hero.roads.some((h) => h.id === road.id);
    const depts = isHero || road.type === 'Major Arterial' ? DEPARTMENTS : DEPARTMENTS.filter(() => r() > 0.35);
    for (const dept of depts) {
      utilities.push({
        id: `${cityId}-UTL-${String(utilSeq++).padStart(3, '0')}`,
        cityId,
        roadId: road.id,
        department: dept,
        owner: OWNERS[dept],
        depthM: depthFor(dept, r),
        installedDate: daysAgo(randInt(600, 6500, r)),
        condition: pick(CONDITIONS, r),
        lastMaintenance: daysAgo(randInt(30, 900, r)),
        risk: pick(RISKS, r),
        dataSource: 'simulated',
      });
    }
  }

  // Extra scattered projects for volume, across the base roads
  let projSeq = hero.projects.length + 100;
  const statuses: Project['status'][] = ['Planned', 'Pending Approval', 'Active', 'Completed', 'Coordinated'];
  const scatterProjects: Project[] = [];
  for (let i = 0; i < 14; i++) {
    const road = pick(baseRoads.length ? baseRoads : roads, r);
    const dept = pick(DEPARTMENTS, r);
    const status = pick(statuses, r);
    const durationDays = randInt(3, 12, r);
    const lengthM = randInt(30, 180, r);
    const maxOffset = Math.max(0, Math.floor(road.lengthKm * 1000 - lengthM));
    const segmentStart = randInt(0, maxOffset, r);

    // Keep demo project status and dates logically consistent.
    let startDate: string;
    let endDate: string;
    if (status === 'Completed') {
      const endDaysAgo = randInt(1, 90, r);
      startDate = daysAgo(endDaysAgo + durationDays);
      endDate = daysAgo(endDaysAgo);
    } else if (status === 'Active') {
      startDate = daysAgo(randInt(0, 3, r));
      endDate = daysFromNow(randInt(2, 8, r));
    } else {
      const startInDays = randInt(2, 60, r);
      startDate = daysFromNow(startInDays);
      endDate = daysFromNow(startInDays + durationDays);
    }

    const purpose = pick(PURPOSES, r);
    scatterProjects.push({
      id: `${cityId}-PRJ-${String(projSeq++).padStart(4, '0')}`,
      cityId,
      roadId: road.id,
      department: dept,
      purpose,
      startDate,
      endDate,
      lengthM,
      depthM: Math.round((0.8 + r() * 2.2) * 10) / 10,
      urgency: pick(['Normal', 'Normal', 'Normal', 'High', 'Critical'], r),
      contractor: pick(CONTRACTORS, r),
      description: `${purpose} work for ${dept.toLowerCase()} infrastructure on ${road.name}.`,
      status,
      estimatedCostLakh: Math.round((1.2 + r() * 6) * 10) / 10,
      startOffsetM: segmentStart,
      endOffsetM: segmentStart + lengthM,
      locationSource: 'simulated',
    });
  }

  // A couple of extra deliberate overlaps elsewhere so Conflict Center isn't single-road.
  if (baseRoads.length > 0) {
    const extraRoad = pick(baseRoads, r);
    scatterProjects.push(
      {
        id: `${cityId}-PRJ-${String(projSeq++).padStart(4, '0')}`, cityId, roadId: extraRoad.id, department: 'Water', purpose: 'Replacement',
        startDate: daysFromNow(7), endDate: daysFromNow(15), lengthM: 85, depthM: 1.9, urgency: 'Normal',
        contractor: pick(CONTRACTORS, r), description: `Pipeline replacement on ${extraRoad.name}.`, status: 'Planned', estimatedCostLakh: 3.4,
        startOffsetM: 40, endOffsetM: 125, locationSource: 'simulated',
      },
      {
        id: `${cityId}-PRJ-${String(projSeq++).padStart(4, '0')}`, cityId, roadId: extraRoad.id, department: 'Sewerage', purpose: 'Repair',
        startDate: daysFromNow(9), endDate: daysFromNow(13), lengthM: 65, depthM: 2.4, urgency: 'High',
        contractor: pick(CONTRACTORS, r), description: `Sewer line repair on ${extraRoad.name}.`, status: 'Planned', estimatedCostLakh: 2.9,
        startOffsetM: 55, endOffsetM: 120, locationSource: 'simulated',
      },
    );
  }

  // Scattered history for volume
  let histSeq = hero.history.length + 100;
  const scatterHistory: HistoricalExcavation[] = [];
  for (let i = 0; i < 8; i++) {
    const road = pick(roads, r);
    scatterHistory.push({
      id: `${cityId}-HIST-${String(histSeq++).padStart(3, '0')}`,
      cityId,
      roadId: road.id,
      department: pick(DEPARTMENTS, r),
      date: daysAgo(randInt(10, 900, r)),
      purpose: pick(PURPOSES, r),
      lengthM: randInt(30, 160, r),
    });
  }

  const bundle: CityBundle = {
    roads,
    utilities,
    projects: [...hero.projects, ...scatterProjects],
    history: [...hero.history, ...scatterHistory],
  };
  cache.set(cityId, bundle);
  return bundle;
}
