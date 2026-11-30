import { describe, it, expect, beforeEach } from 'vitest';
import { defaultRange, initialRange, saveRange, monthRangeToDates } from '../src/composables/useDefaultRange.js';

describe('defaultRange', () => {
  it('ger innevarande månad + två framåt', () => {
    expect(defaultRange(new Date(2025, 5, 18))).toEqual({ from: '2025-06', to: '2025-08' });
  });
  it('hanterar årsskifte', () => {
    expect(defaultRange(new Date(2025, 10, 1))).toEqual({ from: '2025-11', to: '2026-01' });
  });
});

it('konverterar månadsintervall till datum utfyllt till hela veckor', () => {
  expect(monthRangeToDates({ from: '2026-09', to: '2026-11' }))
    .toEqual({ from: '2026-08-31', to: '2026-12-06' });
});

it('hanterar februari under skottår', () => {
  expect(monthRangeToDates({ from: '2024-02', to: '2024-02' }))
    .toEqual({ from: '2024-01-29', to: '2024-03-03' });
});

describe('initialRange och saveRange', () => {
  const today = new Date(2026, 10, 30);

  beforeEach(() => localStorage.clear());

  it('ger standardintervallet när inget är sparat', () => {
    expect(initialRange(today)).toEqual({ from: '2026-11', to: '2027-01' });
  });

  it('läser tillbaka sparad startmånad och spann', () => {
    saveRange({ from: '2025-06', to: '2025-07' });
    expect(initialRange(today)).toEqual({ from: '2025-06', to: '2025-07' });
  });

  it('ignorerar ett trasigt eller ogiltigt sparat värde', () => {
    for (const value of ['inte json', '{"from":"2025-13","span":2}', '{"from":"2025-06","span":4}', 'null']) {
      localStorage.setItem('calendarRange', value);
      expect(initialRange(today), value).toEqual({ from: '2026-11', to: '2027-01' });
    }
  });

  it('klarar en lagring som kastar', () => {
    const broken = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(() => saveRange({ from: '2025-06', to: '2025-06' }, broken)).not.toThrow();
    expect(initialRange(today, broken)).toEqual({ from: '2026-11', to: '2027-01' });
  });
});
