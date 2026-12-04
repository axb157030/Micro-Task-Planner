// =====================================================================
// shared/rules.js  --  THE RULEBOOK
// =====================================================================
//
// MAIN IDEA (remember this!):
//   This ONE file is used by BOTH the browser (React) and the server (Express).
//   - The browser uses it to give you instant feedback ("title is required").
//   - The server uses it again, because a browser can be tricked or buggy.
//   NEVER TRUST ONLY THE BROWSER. The server must check everything again.
//
// This file is "pure JavaScript": it imports nothing, so it runs anywhere.
//
// Dates are saved as simple parts ({year, month, day, hour, minute}) instead
// of one big timestamp. Why? A timestamp can shift by a few hours when the
// server and your computer are in different time zones. Parts never shift.

// ---------------------------------------------------------------------
// 1. CONSTANTS (numbers and lists the whole app agrees on)
// ---------------------------------------------------------------------

// The five pieces of a date, in the order they must be filled in.
export const PARTS = ['year', 'month', 'day', 'hour', 'minute'];

// The priority words, from least to most important.
export const PRIORITY_WORDS = ['low', 'medium', 'high', 'urgent'];

// A number for each word, so words and numbers (1-5) can be compared.
export const WORD_RANK = { low: 1, medium: 3, high: 4, urgent: 5 };

// Size limits. Limits protect the database from huge or broken data.
export const MAX_TITLE = 120; // letters in a title
export const MAX_TEXT = 2000; // letters in a description or note

// DATABASE LIMITS (you asked for a cap, so here it is).
// Change these two numbers to change the limits everywhere (browser + server).
export const MAX_TASKS = 10000; // most tasks the database will hold
export const MAX_SUBTASKS_PER_TASK = 100; // most micro-steps inside ONE task

// If a date part is left blank, these are used: today at 6:00 AM.
export const DEFAULT_HOUR = 6;
export const DEFAULT_MINUTE = 0;

// Years outside this range are rejected (catches typos like year 20260).
export const MIN_YEAR = 2000;
export const MAX_YEAR = 2100;

export const DEFAULT_PRIORITY = { mode: 'word', value: 'medium' };

// ---------------------------------------------------------------------
// 2. DATE HELPERS
// ---------------------------------------------------------------------

// A date with nothing filled in.
export const emptyDate = () => ({ year: null, month: null, day: null, hour: null, minute: null });

// "Is every part blank?"  (`d[k] == null` is true for both null and undefined)
export const isEmptyDate = (d) => !d || PARTS.every((k) => d[k] == null);

// "Are all five parts real whole numbers?"
export const isCompleteDate = (d) => !!d && PARTS.every((k) => Number.isInteger(d[k]));

// How many days does this month have? (28, 29, 30 or 31)
export function daysInMonth(year, month) {
  // TRICK: day 0 of the NEXT month is the LAST day of THIS month.
  // (month is 1-12 here, so passing `month` as-is already means "next month".)
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * THE CHAIN RULE: you cannot fill in a later part without the earlier one.
 *   day needs month, month needs year, hour needs day, minute needs hour.
 * Returns a list of error messages (an empty list means "all good").
 */
export function chainErrors(d, label) {
  const errors = [];
  if (!d) return errors;
  for (let i = 1; i < PARTS.length; i += 1) {
    // "this part has a value, but the part before it is blank" = broken chain
    if (d[PARTS[i]] != null && d[PARTS[i - 1]] == null) {
      errors.push(`${label}: set the ${PARTS[i - 1]} before the ${PARTS[i]}.`);
    }
  }
  return errors;
}

// Blank parts become today's date at 6:00 AM. A fully blank date stays blank.
export function fillDefaults(d, now = new Date()) {
  if (isEmptyDate(d)) return emptyDate();
  return {
    year: d.year ?? now.getFullYear(), // `??` means "use this if the left side is null"
    month: d.month ?? now.getMonth() + 1, // JS months start at 0, ours start at 1
    day: d.day ?? now.getDate(),
    hour: d.hour ?? DEFAULT_HOUR,
    minute: d.minute ?? DEFAULT_MINUTE,
  };
}

// Is each part inside its allowed range? (month 1-12, hour 0-23, ...)
export function rangeErrors(d, label) {
  const errors = [];
  const bad = (part) => errors.push(`${label}: ${part} is not valid.`);
  // `else if` means we report only the FIRST problem, not five at once.
  if (!Number.isInteger(d.year) || d.year < MIN_YEAR || d.year > MAX_YEAR) bad('year');
  else if (!Number.isInteger(d.month) || d.month < 1 || d.month > 12) bad('month');
  else if (!Number.isInteger(d.day) || d.day < 1 || d.day > daysInMonth(d.year, d.month)) bad('day');
  else if (!Number.isInteger(d.hour) || d.hour < 0 || d.hour > 23) bad('hour');
  else if (!Number.isInteger(d.minute) || d.minute < 0 || d.minute > 59) bad('minute');
  return errors;
}

// Turn a date into ONE number (milliseconds) so two dates can be compared
// with < and >. "Wall" = wall-clock: no time zone involved.
export function toWall(d) {
  return isCompleteDate(d) ? Date.UTC(d.year, d.month - 1, d.day, d.hour, d.minute) : null;
}

// The reverse of toWall: one number back into date parts.
export function fromWall(ms) {
  const x = new Date(ms);
  return {
    year: x.getUTCFullYear(),
    month: x.getUTCMonth() + 1,
    day: x.getUTCDate(),
    hour: x.getUTCHours(),
    minute: x.getUTCMinutes(),
  };
}

// "Right now" on that same no-time-zone timeline (uses YOUR computer's clock).
export function nowWall(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());
}

// ---------------------------------------------------------------------
// 3. PRIORITY HELPERS
// ---------------------------------------------------------------------

// Priority as a number 1-5, whether it was saved as a word or a number.
export function rankOf(p) {
  if (!p) return 3;
  return p.mode === 'number' ? Number(p.value) : WORD_RANK[p.value] ?? 3;
}

export function priorityErrors(p) {
  if (!p || typeof p !== 'object') return ['Priority is not valid.'];
  if (p.mode === 'number') {
    const n = Number(p.value);
    return Number.isInteger(n) && n >= 1 && n <= 5 ? [] : ['Priority number must be 1 to 5.'];
  }
  if (p.mode === 'word') {
    return PRIORITY_WORDS.includes(p.value) ? [] : ['Priority word must be low, medium, high or urgent.'];
  }
  return ['Priority mode must be "number" or "word".'];
}

// ---------------------------------------------------------------------
// 4. VALIDATION  (the big one)
// ---------------------------------------------------------------------

// Make sure we have a string, and trim spaces off both ends.
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * Check ONE task or micro-step and return a cleaned-up copy.
 *
 *   raw     the thing to check (for edits, merge it with the old item first)
 *   parent  for micro-steps: the task they belong to
 *   fill    true = blank date parts get default values (the browser does this)
 *
 * Returns { value, errors }:
 *   value  = the cleaned item (safe to save)
 *   errors = list of readable messages. EMPTY LIST = valid.
 */
export function validateItem(raw, { parent = null, fill = false, now = new Date() } = {}) {
  const errors = [];
  const input = raw || {};

  // --- title (required) ---
  const title = text(input.title);
  if (!title) errors.push('A title is required.');
  if (title.length > MAX_TITLE) errors.push(`Title must be ${MAX_TITLE} characters or fewer.`);

  // --- description and notes (optional, but length-limited) ---
  const description = text(input.description);
  const notes = text(input.notes);
  if (description.length > MAX_TEXT) errors.push('Description is too long.');
  if (notes.length > MAX_TEXT) errors.push('Notes are too long.');

  // --- priority ---
  const priority = input.priority ?? DEFAULT_PRIORITY;
  errors.push(...priorityErrors(priority));

  // --- start and due dates ---
  const dates = {};
  for (const [key, label] of [['start', 'Start date'], ['due', 'Due date']]) {
    // WHY THE MERGE `{ ...emptyDate(), ...input[key] }`?
    // Incoming data may be missing parts (for example only { month: 3 }).
    // Starting from a complete blank date and laying the incoming parts on
    // top guarantees every part exists, so later code never crashes on
    // `undefined`. It also makes a COPY, so we never change the caller's data.
    let d = input[key] && typeof input[key] === 'object' ? { ...emptyDate(), ...input[key] } : emptyDate();

    const chain = chainErrors(d, label);
    errors.push(...chain);
    if (chain.length === 0 && !isEmptyDate(d)) {
      if (fill) d = fillDefaults(d, now);
      if (!isCompleteDate(d)) {
        errors.push(`${label}: fill in year, month, day, hour and minute (or clear it).`);
      } else {
        errors.push(...rangeErrors(d, label));
      }
    }
    dates[key] = d;
  }

  // --- start must be BEFORE due (not equal, not after) ---
  const startMs = toWall(dates.start);
  const dueMs = toWall(dates.due);
  if (startMs != null && dueMs != null && startMs >= dueMs) {
    errors.push('The start date must be before the due date (they cannot overlap or match).');
  }

  // --- a micro-step must fit INSIDE its parent task's time window ---
  if (parent) {
    const pStart = toWall(parent.start);
    const pDue = toWall(parent.due);
    for (const [ms, label] of [[startMs, 'start'], [dueMs, 'due']]) {
      if (ms == null) continue;
      if (pStart != null && ms < pStart) errors.push(`The ${label} date is before the parent task starts.`);
      if (pDue != null && ms > pDue) errors.push(`The ${label} date is after the parent task is due.`);
    }
  }

  // --- backup task ("Plan B"), optional ---
  let backup = null;
  if (input.backup) {
    const bTitle = text(input.backup.title);
    if (!bTitle) errors.push('The backup task needs a title (or remove the backup).');
    if (bTitle.length > MAX_TITLE) errors.push('Backup title is too long.');
    const bNotes = text(input.backup.notes);
    if (bNotes.length > MAX_TEXT) errors.push('Backup notes are too long.');
    backup = { title: bTitle, notes: bNotes, completed: !!input.backup.completed };
  }

  // Build the clean copy. Only KNOWN fields are copied, so strangers'
  // extra fields (like "isAdmin: true") can never sneak into the database.
  return {
    errors,
    value: {
      title,
      description,
      notes,
      priority: priority.mode === 'number' ? { mode: 'number', value: Number(priority.value) } : { mode: 'word', value: priority.value },
      start: dates.start,
      due: dates.due,
      completed: !!input.completed,
      backup,
    },
  };
}

// ---------------------------------------------------------------------
// 5. RELATIONSHIP CHECKS (tasks <-> micro-steps)
// ---------------------------------------------------------------------

// When a task's dates change, which micro-steps would no longer fit inside?
export function childrenOutsideParent(parent, children) {
  const pStart = toWall(parent.start);
  const pDue = toWall(parent.due);
  const outside = [];
  for (const c of children) {
    const values = [toWall(c.start), toWall(c.due)].filter((v) => v != null);
    if (values.some((v) => (pStart != null && v < pStart) || (pDue != null && v > pDue))) outside.push(c);
  }
  return outside;
}

// Which other items overlap in time with this one?
// Only items with BOTH a start and a due date can be compared.
// Two windows overlap when each one starts before the other ends.
export function findOverlaps(value, others) {
  const s = toWall(value.start);
  const e = toWall(value.due);
  if (s == null || e == null) return [];
  return others.filter((o) => {
    const os = toWall(o.start);
    const oe = toWall(o.due);
    return os != null && oe != null && s < oe && os < e;
  });
}

// ---------------------------------------------------------------------
// 6. LIMIT CHECKS (new!)
// ---------------------------------------------------------------------
// These return a message when a limit would be broken, or null when fine.
// Both the server (real database) and the session store (memory) call them,
// so the limit behaves the same no matter where tasks are kept.

// `currentCount` = how many tasks are stored now. `adding` = how many we want to add.
export function taskLimitError(currentCount, adding = 1) {
  if (currentCount + adding > MAX_TASKS) {
    return `The limit is ${MAX_TASKS.toLocaleString('en-US')} tasks and ${currentCount.toLocaleString('en-US')} are already stored. Delete some tasks first.`;
  }
  return null;
}

// `currentCount` = micro-steps already inside this task.
export function subtaskLimitError(currentCount, adding = 1) {
  if (currentCount + adding > MAX_SUBTASKS_PER_TASK) {
    return `One task can hold at most ${MAX_SUBTASKS_PER_TASK} micro-steps.`;
  }
  return null;
}
