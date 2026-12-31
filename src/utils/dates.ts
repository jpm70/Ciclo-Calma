const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Converts YYYY-MM-DD into a UTC midnight epoch day number for timezone-safe math. */
export function toDayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Difference in whole calendar days: a - b */
export function diffDays(isoA: string, isoB: string): number {
  return toDayNumber(isoA) - toDayNumber(isoB);
}

/** Adds days to an ISO date string safely without DST issues. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/** Returns today's (or the given instant's) date in local browser time as YYYY-MM-DD. */
export function getTodayIso(now: Date = new Date()): string {
  const yy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

const SHORT_MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

const LONG_MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

export function formatShortDateEs(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${SHORT_MONTHS_ES[m - 1]} ${y}`;
}

export function formatDayMonthEs(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const [, m, d] = isoDate.split('-').map(Number);
  return `${d} ${SHORT_MONTHS_ES[m - 1]}`;
}

export function formatMonthYearEs(year: number, monthIndex0: number): string {
  return `${LONG_MONTHS_ES[monthIndex0]} ${year}`;
}

export function formatIsoFromParts(year: number, monthIndex0: number, day: number): string {
  const mm = String(monthIndex0 + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function formatMonthKeyLabelEs(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  return `${SHORT_MONTHS_ES[m - 1]} ${String(y).slice(2)}`;
}

/** Shifts a YYYY-MM key by deltaMonths. */
export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Builds a Monday-first calendar grid (always 35 or 42 cells). */
export function buildMonthGrid(year: number, monthIndex0: number): {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex0, 1));
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startWeekdayMon = (firstOfMonth.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const totalCells = startWeekdayMon + daysInMonth > 35 ? 42 : 35;

  const firstGridDate = addDays(formatIsoFromParts(year, monthIndex0, 1), -startWeekdayMon);
  const cells: { iso: string; day: number; inCurrentMonth: boolean }[] = [];

  for (let i = 0; i < totalCells; i++) {
    const iso = addDays(firstGridDate, i);
    const [cy, cm, cd] = iso.split('-').map(Number);
    cells.push({
      iso,
      day: cd,
      inCurrentMonth: cy === year && cm === monthIndex0 + 1,
    });
  }

  return cells;
}
