// =====================================================================
// client/src/lib/dateParts.js  --  RULES FOR THE FIVE DATE DROPDOWNS
// =====================================================================
// MAIN IDEA: the date picker is five dropdowns (year, month, day, hour, minute)
// that unlock one after another. These helpers keep that chain rule true.

import { PARTS, daysInMonth, fillDefaults, isCompleteDate, isEmptyDate } from '@shared/rules.js';
import { formatDateTime } from './format.js';

/**
 * Change one part of a date while keeping the chain rule true:
 * clearing a part also clears every later part (no minute without an hour, etc.).
 */
export function setPart(date, key, value) {
  const next = { ...date, [key]: value };
  if (value == null) {
    for (let i = PARTS.indexOf(key); i < PARTS.length; i += 1) next[PARTS[i]] = null;
  }
  if (next.year != null && next.month != null && next.day != null) {
    next.day = Math.min(next.day, daysInMonth(next.year, next.month));
  }
  return next;
}

/** A part can only be edited once the part before it has a value. */
export function isPartEnabled(date, key) {
  const i = PARTS.indexOf(key);
  return i === 0 || date[PARTS[i - 1]] != null;
}

export function todayAtSix(now = new Date()) {
  return fillDefaults({ year: now.getFullYear(), month: null, day: null, hour: null, minute: null }, now);
}

/** Human preview of what will be saved, including defaulted parts. */
export function previewDate(date, now = new Date()) {
  if (isEmptyDate(date)) return 'No date set';
  const filled = fillDefaults(date, now);
  const text = formatDateTime(filled);
  return isCompleteDate(date) ? text : `${text} (unset parts use today / 6:00 AM)`;
}
