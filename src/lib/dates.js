// Flyttar ett datum (UTC) till torsdagen i samma ISO-vecka.
function isoThursday(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Må=0 … Sö=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3);
  return d;
}

// ISO 8601-veckonummer. Vecka 1 = veckan som innehåller årets första torsdag.
export function isoWeekNumber(date) {
  const d = isoThursday(date);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);
  const diffMs = d.getTime() - firstThursday.getTime();
  return 1 + Math.round(diffMs / (7 * 24 * 3600 * 1000));
}

// ISO-veckans år = årtalet för veckans torsdag.
export function isoWeekYear(date) {
  return isoThursday(date).getUTCFullYear();
}

function parseMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return { year, month }; // month: 1-12
}

function monthIndex(monthKey) {
  const { year, month } = parseMonth(monthKey);
  return year * 12 + (month - 1);
}

function formatMonth(index) {
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function monthSpanCount(fromMonth, toMonth) {
  return monthIndex(toMonth) - monthIndex(fromMonth) + 1;
}

// Flyttar hela intervallet delta månader (negativt = bakåt) och behåller
// spannets längd. Går över årsskiften.
export function shiftMonthRange({ from, to }, delta) {
  return { from: formatMonth(monthIndex(from) + delta), to: formatMonth(monthIndex(to) + delta) };
}

// Intervallet som börjar på fromMonth och omfattar span månader.
export function monthRangeOfSpan(fromMonth, span) {
  return { from: fromMonth, to: formatMonth(monthIndex(fromMonth) + span - 1) };
}

export function enumerateMonths(fromMonth, toMonth) {
  const result = [];
  for (let i = monthIndex(fromMonth); i <= monthIndex(toMonth); i++) {
    result.push(formatMonth(i));
  }
  return result;
}

const WEEKDAY_LABELS = ['Må', 'Ti', 'On', 'To', 'Fr', 'Lö', 'Sö'];
const MONTH_NAMES = [
  'JANUARI', 'FEBRUARI', 'MARS', 'APRIL', 'MAJ', 'JUNI',
  'JULI', 'AUGUSTI', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DECEMBER',
];
const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAJ', 'JUN', 'JUL', 'AUG', 'SEP', 'OKT', 'NOV', 'DEC'];

// Lokal midnatt för ett ISO-datum, så att datumet inte glider en dag i någon tidszon.
export function fromIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function weekdayIndexOf(date) {
  return (date.getDay() + 6) % 7; // Må=0 … Sö=6
}

// Månadsintervallet utfyllt till hela ISO-veckor: från måndagen på eller före
// från-månadens första dag till söndagen på eller efter till-månadens sista.
// Datumen beräknas lokalt med setDate, så sommartid flyttar aldrig en dag.
function weekAlignedDates(fromMonth, toMonth) {
  const { year: fy, month: fm } = parseMonth(fromMonth);
  const { year: ty, month: tm } = parseMonth(toMonth);
  const start = new Date(fy, fm - 1, 1);
  start.setDate(start.getDate() - weekdayIndexOf(start));
  const end = new Date(ty, tm, 0); // sista dagen i toMonth
  end.setDate(end.getDate() + 6 - weekdayIndexOf(end));
  return { start, end };
}

export function weekAlignedRange(fromMonth, toMonth) {
  const { start, end } = weekAlignedDates(fromMonth, toMonth);
  return { from: toIso(start), to: toIso(end) };
}

// Bygger kolumnobjektet för en dag. inSelectedMonths är false för
// utfyllnadsdagar före/efter de valda månaderna, som bara visas för att fylla veckor.
function makeColumn(date, inSelectedMonths) {
  const weekdayIndex = weekdayIndexOf(date);
  return {
    inSelectedMonths,
    iso: toIso(date),
    day: date.getDate(),
    weekdayLabel: WEEKDAY_LABELS[weekdayIndex],
    weekdayIndex,
    isWeekend: weekdayIndex >= 5,
    isoWeek: isoWeekNumber(date),
    isoWeekYear: isoWeekYear(date),
    monthKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
    monthShort: MONTH_SHORT[date.getMonth()],
    monthLabel: `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`,
  };
}

export function generateColumns(fromMonth, toMonth) {
  const { start, end } = weekAlignedDates(fromMonth, toMonth);
  const first = monthIndex(fromMonth);
  const last = monthIndex(toMonth);
  const columns = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const index = d.getFullYear() * 12 + d.getMonth();
    columns.push(makeColumn(d, index >= first && index <= last));
  }
  return columns;
}

// En kolumn per dag från from till to (ISO-datum) inklusive, utan utfyllnad till
// hela veckor. Alla kolumner räknas som valda.
export function generateDayColumns(from, to) {
  const end = fromIso(to);
  const columns = [];
  for (let d = fromIso(from); d <= end; d.setDate(d.getDate() + 1)) {
    columns.push(makeColumn(d, true));
  }
  return columns;
}
