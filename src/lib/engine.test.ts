import { describe, it, expect } from 'vitest';
import type { Project } from '../data/types';
import { roadsForCity } from '../data/roads';
import {
  daysBetween,
  daysSince,
  rangesOverlap,
  scoreToRisk,
  computeConflictScore,
  spatialOverlap,
  detectConflicts,
  estimateCoordination,
} from './engine';

const road = roadsForCity('jaipur')[0];

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'test-project',
    cityId: 'jaipur',
    roadId: road.id,
    department: 'Water',
    purpose: 'Repair',
    startDate: '2027-01-10',
    endDate: '2027-01-15',
    lengthM: 100,
    depthM: 1.5,
    urgency: 'Normal',
    contractor: 'Test contractor',
    description: 'Test project',
    status: 'Planned',
    estimatedCostLakh: 3,
    startOffsetM: 100,
    endOffsetM: 200,
    locationSource: 'simulated',
    ...overrides,
  };
}

describe('UNDERGROUND ONE engine', () => {
  it('calculates calendar days between two dates', () => {
    expect(daysBetween('2026-09-01', '2026-09-05')).toBe(4);
  });

  it('checks date-range overlap inclusively', () => {
    expect(rangesOverlap('2026-09-01', '2026-09-10', '2026-09-05', '2026-09-15')).toBe(true);
    expect(rangesOverlap('2026-09-01', '2026-09-10', '2026-09-11', '2026-09-15')).toBe(false);
    expect(rangesOverlap('invalid', '2026-09-10', '2026-09-05', '2026-09-15')).toBe(false);
    expect(rangesOverlap('2026-02-31', '2026-03-10', '2026-03-01', '2026-03-05')).toBe(false);
  });

  it('uses the supplied current date for days-since calculations', () => {
    expect(daysSince('2026-12-01', new Date(2026, 11, 22))).toBe(21);
    expect(daysSince('2026-12-25', new Date(2026, 11, 22))).toBe(-3);
  });

  it('classifies risk scores correctly', () => {
    expect(scoreToRisk(80)).toBe('CRITICAL');
    expect(scoreToRisk(60)).toBe('HIGH');
    expect(scoreToRisk(40)).toBe('MODERATE');
    expect(scoreToRisk(20)).toBe('LOW');
  });

  it('includes project urgency in the risk score', () => {
    const normal = computeConflictScore(road, [makeProject({ urgency: 'Normal' })]);
    const emergency = computeConflictScore(road, [makeProject({ urgency: 'Emergency' })]);
    expect(normal.urgency).toBe(0);
    expect(emergency.urgency).toBe(10);
    expect(emergency.total).toBeGreaterThan(normal.total);
  });

  it('detects segment overlap only when both projects have valid offsets', () => {
    expect(spatialOverlap(makeProject(), makeProject({ id: 'b', startOffsetM: 150, endOffsetM: 250 }))).toBe(true);
    expect(spatialOverlap(makeProject(), makeProject({ id: 'b', startOffsetM: 220, endOffsetM: 300 }))).toBe(false);
    expect(spatialOverlap(makeProject(), makeProject({ id: 'b', startOffsetM: 200, endOffsetM: 300 }))).toBe(false);
    expect(spatialOverlap(makeProject(), makeProject({ id: 'b', startOffsetM: undefined, endOffsetM: undefined }))).toBe(false);
  });

  it('does not flag projects on different segments of the same road', () => {
    const a = makeProject({ id: 'a', startOffsetM: 0, endOffsetM: 80 });
    const b = makeProject({ id: 'b', department: 'Electricity', startOffsetM: 200, endOffsetM: 280 });
    expect(detectConflicts([a, b])).toHaveLength(0);
  });

  it('does not flag projects on the same segment when their dates do not overlap', () => {
    const a = makeProject({ id: 'a' });
    const b = makeProject({ id: 'b', department: 'Electricity', startDate: '2027-02-01', endDate: '2027-02-05' });
    expect(detectConflicts([a, b])).toHaveLength(0);
  });

  it('does not merge transitive overlaps into a false three-project conflict', () => {
    const a = makeProject({ id: 'a', startOffsetM: 0, endOffsetM: 100 });
    const b = makeProject({ id: 'b', department: 'Electricity', startOffsetM: 50, endOffsetM: 150 });
    const c = makeProject({ id: 'c', department: 'Gas', startOffsetM: 125, endOffsetM: 225 });
    const groups = detectConflicts([a, b, c]);
    expect(groups.length).toBe(2);
    expect(groups.every((group) => group.projects.length === 2)).toBe(true);
  });

  it('does not claim coordinated savings without a common segment and time window', () => {
    const a = makeProject({ id: 'a', startOffsetM: 0, endOffsetM: 100 });
    const b = makeProject({ id: 'b', department: 'Electricity', startOffsetM: 110, endOffsetM: 210 });
    const c = makeProject({ id: 'c', department: 'Gas', startOffsetM: 50, endOffsetM: 150, startDate: '2027-02-01', endDate: '2027-02-05' });
    const estimate = estimateCoordination([a, b, c], road);
    expect(estimate.savingsLakh).toBe(0);
    expect(estimate.disruptionAfter).toBe(estimate.disruptionBefore);
  });

  it('flags projects only when different departments overlap in both segment and time', () => {
    const a = makeProject({ id: 'a' });
    const b = makeProject({ id: 'b', department: 'Electricity', startOffsetM: 150, endOffsetM: 230 });
    const conflicts = detectConflicts([a, b]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].projects).toHaveLength(2);
    expect(conflicts[0].departments).toContain('Water');
    expect(conflicts[0].departments).toContain('Electricity');
  });

  it('estimates savings only across the segment and dates shared by every project', () => {
    const a = makeProject({ id: 'a', startOffsetM: 100, endOffsetM: 220, startDate: '2027-01-10', endDate: '2027-01-20' });
    const b = makeProject({ id: 'b', department: 'Electricity', startOffsetM: 150, endOffsetM: 260, startDate: '2027-01-15', endDate: '2027-01-25' });
    const estimate = estimateCoordination([a, b], road);

    expect(estimate.savingsLakh).toBeGreaterThan(0);
    expect(estimate.coordinated.excavationEvents).toBe(1);
    expect(estimate.coordinated.windowStart).toBe('2027-01-15');
    expect(estimate.coordinated.windowEnd).toBe('2027-01-20');
  });

  it('does not report negative potential savings', () => {
    const estimate = estimateCoordination([makeProject()], road);
    expect(estimate.savingsLakh).toBeGreaterThanOrEqual(0);
  });
});
