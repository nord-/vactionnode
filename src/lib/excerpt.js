// Utdrag för utskrift: en exakt period i egen flik. Ren logik utan DOM eller
// nätverk. Allt räknas i UTC så att sommartidsbytet aldrig ger en dag för
// mycket eller för lite.

export const MAX_EXCERPT_DAYS = 92;
export const EXCERPT_PATH = '/utdrag';

const DAY_MS = 24 * 3600 * 1000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

// Datumet som UTC-millisekunder, eller null om strängen inte är ett riktigt
// kalenderdatum (fel format eller t.ex. 30 feb).
function utcMs(iso) {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  const exists = date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
  return exists ? ms : null;
}

// Antal dagar mellan två ISO-datum, båda ändar inräknade.
export function inclusiveDays(fromIso, toIso) {
  return Math.round((utcMs(toIso) - utcMs(fromIso)) / DAY_MS) + 1;
}

// Hash-URL för ett utdrag, t.ex. '#/utdrag?from=2026-12-20&to=2027-01-06&group=3'.
export function excerptHash({ from, to, groupId }) {
  const params = new URLSearchParams({ from, to, group: groupId });
  return `#${EXCERPT_PATH}?${params.toString()}`;
}

// Tolkar ruttvärdet från useHashRoute. Returnerar null när utdraget saknar
// giltig period; en saknad grupp räknas som alla.
export function parseExcerptRoute(route) {
  const queryStart = route.indexOf('?');
  if (queryStart === -1 || route.slice(0, queryStart) !== EXCERPT_PATH) return null;

  const params = new URLSearchParams(route.slice(queryStart + 1));
  const from = params.get('from');
  const to = params.get('to');
  if (!from || !to) return null;

  const fromMs = utcMs(from);
  const toMs = utcMs(to);
  if (fromMs === null || toMs === null || fromMs > toMs) return null;
  if (inclusiveDays(from, to) > MAX_EXCERPT_DAYS) return null;

  return { from, to, groupId: params.get('group') || 'all' };
}

// Förifyllning från månadsintervallet i kalendern: första dagen i från-månaden
// till sista dagen i till-månaden.
export function excerptPrefill({ from, to }, groupFilterId) {
  const [toYear, toMonth] = to.split('-').map(Number);
  // Dag 0 i nästa månad (månaderna är 1-baserade här) är sista dagen i to-månaden.
  const lastDay = new Date(Date.UTC(toYear, toMonth, 0)).getUTCDate();
  return {
    from: `${from}-01`,
    to: `${to}-${String(lastDay).padStart(2, '0')}`,
    groupId: groupFilterId,
  };
}
