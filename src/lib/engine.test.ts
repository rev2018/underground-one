
import { describe, it, expect } from 'vitest';
import { daysBetween, rangesOverlap, scoreToRisk } from './engine';

describe('UNDERGROUND ONE Tests', () => {

  it('calculates days between two dates', () => {
    expect(daysBetween('2026-09-01', '2026-09-05')).toBe(4);
  });

  it('checks whether two project date ranges overlap', () => {
    expect(
      rangesOverlap(
        '2026-09-01',
        '2026-09-10',
        '2026-09-05',
        '2026-09-15'
      )
    ).toBe(true);
  });

  it('classifies risk scores correctly', () => {
    expect(scoreToRisk(80)).toBe('CRITICAL');
    expect(scoreToRisk(60)).toBe('HIGH');
    expect(scoreToRisk(40)).toBe('MODERATE');
    expect(scoreToRisk(20)).toBe('LOW');
  });

});
