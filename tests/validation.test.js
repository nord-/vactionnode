import { describe, it, expect } from 'vitest';
import { isValidVacationRange } from '../src/lib/validation.js';

describe('isValidVacationRange', () => {
  it('godtar en enda dag', () => {
    expect(isValidVacationRange('2025-06-16', '2025-06-16')).toBe(true);
  });
  it('godtar end efter start', () => {
    expect(isValidVacationRange('2025-06-16', '2025-06-20')).toBe(true);
  });
  it('avvisar end före start', () => {
    expect(isValidVacationRange('2025-06-20', '2025-06-16')).toBe(false);
  });
  it('har ingen övre gräns', () => {
    expect(isValidVacationRange('2025-01-01', '2025-12-31')).toBe(true);
  });
});
