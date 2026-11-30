import { monthRangeOfSpan, monthSpanCount, weekAlignedRange } from '../lib/dates.js';

function formatMonth(year, monthIndexZeroBased) {
  const y = year + Math.floor(monthIndexZeroBased / 12);
  const m = ((monthIndexZeroBased % 12) + 12) % 12;
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

export function defaultRange(today) {
  const year = today.getFullYear();
  const month = today.getMonth();
  return { from: formatMonth(year, month), to: formatMonth(year, month + 2) };
}

// Senast valda startmånad och antal månader sparas i webbläsaren, så att
// kalendern öppnas där användaren lämnade den. Lagringen kan saknas eller
// kasta (privat fönster, blockerad webbplatsdata); då gäller standardintervallet.
const STORAGE_KEY = 'calendarRange';
const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;
const MAX_SPAN = 3;

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function initialRange(today, storage = browserStorage()) {
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
    const validSpan = Number.isInteger(saved?.span) && saved.span >= 1 && saved.span <= MAX_SPAN;
    if (MONTH_KEY.test(saved?.from) && validSpan) return monthRangeOfSpan(saved.from, saved.span);
  } catch {
    // Trasigt värde eller otillgänglig lagring: använd standardintervallet.
  }
  return defaultRange(today);
}

export function saveRange({ from, to }, storage = browserStorage()) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ from, span: monthSpanCount(from, to) }));
  } catch {
    // Går det inte att spara öppnas kalendern på standardintervallet nästa gång.
  }
}

// defaultRange ger månader; API:et vill ha datum. Kalendern visar hela
// veckor, så intervallet fylls ut på samma sätt som kolumnerna: annars syns
// inte semester som ligger på utfyllnadsdagarna före och efter månaderna.
export function monthRangeToDates({ from, to }) {
  return weekAlignedRange(from, to);
}
