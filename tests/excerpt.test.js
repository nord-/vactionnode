import { describe, it, expect } from 'vitest';
import { MAX_EXCERPT_DAYS, inclusiveDays, excerptHash, parseExcerptRoute, excerptPrefill } from '../src/lib/excerpt.js';

describe('inclusiveDays', () => {
  it('räknar dagar inklusive', () => {
    expect(inclusiveDays('2026-12-20', '2027-01-06')).toBe(18);
    expect(inclusiveDays('2026-06-01', '2026-06-01')).toBe(1);
    expect(inclusiveDays('2026-03-28', '2026-03-30')).toBe(3); // över sommartidsbytet
  });
});

describe('excerptHash och parseExcerptRoute', () => {
  it('URL fram och tillbaka', () => {
    const x = { from: '2026-12-20', to: '2027-01-06', groupId: '3' };
    expect(excerptHash(x)).toBe('#/utdrag?from=2026-12-20&to=2027-01-06&group=3');
    expect(parseExcerptRoute(excerptHash(x).slice(1))).toEqual(x);
  });

  it('saknad grupp blir alla', () => {
    expect(parseExcerptRoute('/utdrag?from=2026-12-20&to=2026-12-21').groupId).toBe('all');
  });

  it.each([
    '/utdrag',
    '/utdrag?from=2026-12-20',
    '/utdrag?from=2026-02-30&to=2026-03-02',
    '/utdrag?from=20-12-2026&to=2027-01-06',
    '/utdrag?from=2026-12-21&to=2026-12-20',
    '/utdrag?from=2026-01-01&to=2026-04-03', // 93 dagar
  ])('avvisar %s', (route) => {
    expect(parseExcerptRoute(route)).toBeNull();
  });

  it('godtar exakt 92 dagar', () => {
    expect(MAX_EXCERPT_DAYS).toBe(92);
    expect(parseExcerptRoute('/utdrag?from=2026-01-01&to=2026-04-02')).not.toBeNull();
  });
});

describe('excerptPrefill', () => {
  it('förifyllt från månadsintervallet', () => {
    expect(excerptPrefill({ from: '2026-12', to: '2026-12' }, 'all')).toEqual({ from: '2026-12-01', to: '2026-12-31', groupId: 'all' });
    expect(excerptPrefill({ from: '2026-12', to: '2027-02' }, '3')).toEqual({ from: '2026-12-01', to: '2027-02-28', groupId: '3' });
    const { from, to } = excerptPrefill({ from: '2026-07', to: '2026-09' }, 'all');
    expect(inclusiveDays(from, to)).toBe(MAX_EXCERPT_DAYS);
  });
});
