export type Department = 'Water' | 'Electricity' | 'Gas' | 'Sewerage' | 'Telecom';

export const DEPARTMENTS: Department[] = ['Water', 'Electricity', 'Gas', 'Sewerage', 'Telecom'];

export const UTILITY_COLOR: Record<Department, string> = {
  Water: 'var(--u-water)',
  Electricity: 'var(--u-electric)',
  Gas: 'var(--u-gas)',
  Telecom: 'var(--u-telecom)',
  Sewerage: 'var(--u-sewer)',
};

export type RoadType = 'Major Arterial' | 'Arterial' | 'Collector' | 'Local Road';
export type TrafficLevel = 'Low' | 'Moderate' | 'High' | 'Very High';
export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
export type Status =
  | 'Planned'
  | 'Pending Approval'
  | 'Active'
  | 'Coordinated'
  | 'Completed'
  | 'Emergency';
export type Urgency = 'Normal' | 'High' | 'Critical' | 'Emergency';
export type Purpose = 'New Installation' | 'Repair' | 'Replacement' | 'Maintenance' | 'Emergency';

export interface Road {
  id: string;
  cityId: string;
  name: string;
  zone: string;
  type: RoadType;
  traffic: TrafficLevel;
  lengthKm: number;
  lastResurfaced: string; // ISO date
  path: [number, number][]; // lat, lng polyline
  center: [number, number];
  /** Simulated geometry must never be treated as a surveyed road alignment. */
  geometrySource?: 'simulated' | 'openstreetmap' | 'surveyed';
}

export interface UtilitySegment {
  id: string;
  cityId: string;
  roadId: string;
  department: Department;
  owner: string;
  depthM: number;
  installedDate: string;
  condition: 'Good' | 'Fair' | 'Poor' | 'Critical';
  lastMaintenance: string;
  risk: RiskLevel;
  /** Only populated when a utility alignment has been surveyed/georeferenced. */
  path?: [number, number][];
  dataSource?: 'simulated' | 'surveyed';
}

export interface Project {
  id: string;
  cityId: string;
  roadId: string;
  department: Department;
  purpose: Purpose;
  startDate: string;
  endDate: string;
  lengthM: number;
  depthM: number;
  urgency: Urgency;
  contractor: string;
  description: string;
  status: Status;
  estimatedCostLakh: number;
  coordinationId?: string;
  /** Distance from the defined road start, in metres; demo data is simulated. */
  startOffsetM?: number;
  endOffsetM?: number;
  locationSource?: 'simulated' | 'surveyed';
  locationPath?: [number, number][];
  actualCostLakh?: number;
  actualDisruptionDays?: number;
}

export interface HistoricalExcavation {
  id: string;
  cityId: string;
  roadId: string;
  department: Department;
  date: string;
  purpose: Purpose;
  lengthM: number;
  costLakh?: number;
}

export interface CoordinationPlan {
  id: string;
  cityId: string;
  roadId: string;
  projectIds: string[];
  departments: Department[];
  windowStart: string;
  windowEnd: string;
  status: 'Awaiting Coordination' | 'Coordination Approved' | 'Rejected';
  savingsLakh: number;
  disruptionBefore: number;
  disruptionAfter: number;
  rejectionReason?: string;
  departmentResponses: Record<string, 'Pending' | 'Accepted' | 'Declined' | 'Alternative Proposed'>;
}

export interface NotificationItem {
  id: string;
  cityId: string;
  type: 'critical' | 'warning' | 'info' | 'success' | 'emergency';
  message: string;
  roadId?: string;
  timestamp: string;
  read: boolean;
}
