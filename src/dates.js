/* One place that decides how dates and times look across KNOXIA.
   Absolute dates:  "Nov 25, 2026"
   Times:           "5:10 AM"
   Date and time:   "Nov 25, 2026, 5:10 AM"
   Relative:        "just now", "30 minutes ago", "Yesterday", "3 days ago", then an absolute date.
   Every function accepts a Date, a timestamp, or a date string, and returns '' for anything invalid. */

const LOCALE = 'en-US';
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Converts a value to a valid Date, or null. A bare "YYYY-MM-DD" is read as that local day (not UTC). */
export function toDate(v) {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : typeof v === 'string' && DAY_ONLY.test(v) ? new Date(`${v}T12:00:00`) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

const DATE_OPTS = { month: 'short', day: 'numeric', year: 'numeric' };
const TIME_OPTS = { hour: 'numeric', minute: '2-digit' };

export function formatDate(v) { const d = toDate(v); return d ? d.toLocaleDateString(LOCALE, DATE_OPTS) : ''; }
export function formatTime(v) { const d = toDate(v); return d ? d.toLocaleTimeString(LOCALE, TIME_OPTS) : ''; }
export function formatDateTime(v) { const d = toDate(v); return d ? `${formatDate(d)}, ${formatTime(d)}` : ''; }

/** "just now", "5 minutes ago", "2 hours ago", "Yesterday", "3 days ago", then a date. */
export function formatRelative(v, now = Date.now()) {
  const d = toDate(v); if (!d) return '';
  const s = Math.max(0, Math.floor((now - d.getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60); if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const days = Math.floor(h / 24); if (days === 1) return 'Yesterday'; if (days < 7) return `${days} days ago`;
  return formatDate(d);
}

/** Chat-style stamp: just the time for today, the full date and time for anything older. */
export function formatStamp(v, now = new Date()) {
  const d = toDate(v); if (!d) return '';
  return d.toDateString() === now.toDateString() ? formatTime(d) : formatDateTime(d);
}
