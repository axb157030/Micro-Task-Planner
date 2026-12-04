// =====================================================================
// client/src/lib/format.js  --  TURNING DATA INTO WORDS PEOPLE READ
// =====================================================================
// MAIN IDEA: the database holds numbers like {month: 12, day: 4}.
// People want "Dec 4 · 6:00 AM". These small functions do that translation.

import { PRIORITY_WORDS, isCompleteDate, isEmptyDate } from '@shared/rules.js';

// Short month and weekday names, used to build readable dates.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_NAMES = MONTHS;
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// pad(5) -> "05". Minutes and hours look better with two digits.
export const pad = (n) => String(n).padStart(2, '0');

// 24-hour parts -> "6:00 AM" / "3:42 PM".
export function formatTime(d) {
  if (!isCompleteDate(d)) return '';
  const h12 = d.hour % 12 === 0 ? 12 : d.hour % 12;
  return `${h12}:${pad(d.minute)} ${d.hour < 12 ? 'AM' : 'PM'}`;
}

// -> "Fri, Dec 4, 2026".
export function formatDay(d) {
  if (!isCompleteDate(d)) return '';
  const wd = WEEKDAYS[new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay()];
  return `${wd}, ${MONTHS[d.month - 1]} ${d.day}, ${d.year}`;
}

export const formatDateTime = (d) => (isCompleteDate(d) ? `${formatDay(d)} · ${formatTime(d)}` : '');

/** Short label for chips: "Dec 2 · 6:00 AM" */
export function formatShort(d) {
  if (!isCompleteDate(d)) return '';
  return `${MONTHS[d.month - 1]} ${d.day} · ${formatTime(d)}`;
}

// The "when" text for a task: both dates, one date, or "Anytime".
export function formatWindow(item) {
  const hasStart = !isEmptyDate(item.start);
  const hasDue = !isEmptyDate(item.due);
  if (hasStart && hasDue) return `${formatShort(item.start)} → ${formatShort(item.due)}`;
  if (hasStart) return `Starts ${formatShort(item.start)}`;
  if (hasDue) return `Due ${formatShort(item.due)}`;
  return 'Anytime';
}

// Priority -> label: words become "High", numbers become "P4".
export function formatPriority(p) {
  if (!p) return 'Medium';
  if (p.mode === 'number') return `P${p.value}`;
  return p.value.charAt(0).toUpperCase() + p.value.slice(1);
}

/** low / mid / high / urgent: drives the colour of the priority flag. */
export function priorityTone(p) {
  if (!p) return 'mid';
  const n = p.mode === 'number' ? Number(p.value) : { low: 1, medium: 3, high: 4, urgent: 5 }[p.value];
  if (n >= 5) return 'urgent';
  if (n === 4) return 'high';
  if (n <= 2) return 'low';
  return 'mid';
}

export { PRIORITY_WORDS };

/** yyyy-mm-dd (from <input type="date">) → comparable wall-clock ms at start or end of that day */
export function dayBoundary(iso, end = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d, end ? 23 : 0, end ? 59 : 0);
}

export function todayIso(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
