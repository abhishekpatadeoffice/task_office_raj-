// Display helpers shared by every My Events screen, so dates, times and
// places look the same everywhere (UAT defects D-10, D-14, D-15, D-16).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Parses "2026-10-20", "2026-10-20T00:00:00.000Z" or a Date into a local Date. */
export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  // Plain dates are calendar dates: build them in local time so they don't shift a day.
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (plain) return new Date(+plain[1], +plain[2] - 1, +plain[3]);
  // "2026-10-20T00:00:00.000Z" for tentative_date is also a calendar date.
  const midnightUtc = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(\.0+)?Z$/.exec(value);
  if (midnightUtc) return new Date(+midnightUtc[1], +midnightUtc[2] - 1, +midnightUtc[3]);
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/** "20 Oct 2026" */
export function formatDate(value: string | Date | null | undefined, fallback = '—'): string {
  const d = toDate(value);
  if (!d) return fallback;
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "18:00:00" / "18:00" → "06:00 PM"; midnight is "12:xx AM" (not "0:xx AM"). */
export function formatTime(value: string | null | undefined, fallback = '—'): string {
  if (!value) return fallback;
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!m) return value;
  let h = +m[1];
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${pad(h)}:${m[2]} ${suffix}`;
}

/** Date + time from an ISO timestamp: "20 Oct 2026, 06:05 PM". */
export function formatDateTime(value: string | Date | null | undefined, fallback = '—'): string {
  const d = toDate(value);
  if (!d) return fallback;
  return `${formatDate(d)}, ${formatTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`)}`;
}

/** "06:00 PM – 11:00 PM", or whichever side exists. */
export function formatTimeRange(start?: string | null, end?: string | null): string {
  const s = start ? formatTime(start) : '';
  const e = end ? formatTime(end) : '';
  if (s && e) return `${s} – ${e}`;
  return s || e || '—';
}

/** Joins venue + city without "null" or trailing commas (UAT D-14). */
export function joinPlace(...parts: (string | null | undefined)[]): string {
  const clean = parts
    .map((p) => (p == null ? '' : String(p).trim()))
    .filter((p) => p && p.toLowerCase() !== 'null' && p.toLowerCase() !== 'undefined');
  return clean.join(', ') || '—';
}

/** Device date "yyyy-MM-dd" (A6 / A11 attendance_date). */
export function apiDate(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Device time "HH:mm:ss" (A6 / A11 attendance_time). */
export function apiTime(d = new Date()): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Local ISO-8601 without zone, matching the A21 sample "2026-10-20T19:05:12.000". */
export function apiLocalIso(d = new Date()): string {
  const ms = String(d.getMilliseconds()).padStart(3, '0');
  return `${apiDate(d)}T${apiTime(d)}.${ms}`;
}

/** `is_group_photo` may arrive as true / "true" / 1 / "1". */
export function isTruthyFlag(v: unknown): boolean {
  return v === true || v === 1 || v === '1' || (typeof v === 'string' && v.toLowerCase() === 'true');
}

/** Lower-case status key for badge classes. */
export function statusKey(v: string | null | undefined): string {
  return (v || '').toString().trim().toLowerCase().replace(/[\s_]+/g, '-');
}

/** Title-cases a status for display: "in_progress" → "In Progress". */
export function statusLabel(v: string | null | undefined, fallback = '—'): string {
  if (!v) return fallback;
  return v
    .toString()
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
}

// ---------------------------------------------------------------------------
// Data size (chip data transfer). The API stores the size in GB
// (`data_size_gb`); users may enter it in MB, GB or TB (1 GB = 1024 MB,
// 1 TB = 1024 GB).
// ---------------------------------------------------------------------------

export const DATA_SIZE_UNITS = ['MB', 'GB', 'TB'] as const;
export type DataSizeUnit = (typeof DATA_SIZE_UNITS)[number];

const GB_PER_UNIT: Record<DataSizeUnit, number> = { MB: 1 / 1024, GB: 1, TB: 1024 };

/** Converts a value in MB / GB / TB to GB, rounded to 4 decimals for the API. */
export function toGb(value: number, unit: DataSizeUnit): number {
  return Math.round(value * GB_PER_UNIT[unit] * 10000) / 10000;
}

/** Splits a stored GB value into the most readable unit, e.g. 0.5 → 512 MB, 2048 → 2 TB. */
export function splitGb(gb: number | string | null | undefined): { value: number; unit: DataSizeUnit } | null {
  const n = Number(gb);
  if (gb === null || gb === undefined || gb === '' || !Number.isFinite(n)) return null;
  const unit: DataSizeUnit = n >= 1024 ? 'TB' : n > 0 && n < 1 ? 'MB' : 'GB';
  // MB to 1 decimal (500 MB, not 500.02 MB — the API keeps 4 decimals of GB); GB / TB to 2.
  const factor = unit === 'MB' ? 10 : 100;
  return { value: Math.round((n / GB_PER_UNIT[unit]) * factor) / factor, unit };
}

/** Display text for a stored GB value, e.g. "512 MB", "42.5 GB", "1.5 TB". */
export function formatDataSize(gb: number | string | null | undefined, fallback = '—'): string {
  const s = splitGb(gb);
  return s ? `${s.value} ${s.unit}` : fallback;
}

