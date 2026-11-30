export function isValidVacationRange(start, end) {
  return Boolean(start) && Boolean(end) && end >= start;
}

