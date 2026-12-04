// =====================================================================
// client/src/lib/exporters.js  --  DOWNLOADING TASKS AS A SIMPLE .md FILE
// =====================================================================
//
// MAIN IDEA: a Markdown (.md) file is just plain text with a few easy marks:
//   "## Title" makes a heading, "- item" makes a bullet, "**x**" makes bold.
// You can open it in ANY text editor, and many apps show it prettily.
// Everything happens in your browser. Nothing is uploaded anywhere.

import { toWall } from '@shared/rules.js';
import { dayBoundary, formatPriority, formatWindow, pad } from './format.js';
import { progressOf, statusOf } from './derive.js';

/* ------------------------------------------------------------------ */
/* Part 1: picking which tasks to include                              */
/* ------------------------------------------------------------------ */

// The time span an item covers: [from, to] in "wall-clock" milliseconds.
// An item with only one date counts as a single moment. No dates = null.
function windowOf(item) {
  const s = toWall(item.start);
  const d = toWall(item.due);
  if (s == null && d == null) return null;
  return [s ?? d, d ?? s];
}

// Does this item's span touch the range [from, to]?
const intersects = (item, from, to) => {
  const w = windowOf(item);
  return !!w && w[0] <= to && w[1] >= from;
};

/**
 * `range` is null for "everything", or { from: 'yyyy-mm-dd', to: 'yyyy-mm-dd' }.
 * A task is included if IT or any of its micro-steps falls inside the range.
 */
export function tasksInRange(tasks, range) {
  if (!range) return tasks;
  const from = range.from ? dayBoundary(range.from) : -Infinity;
  const to = range.to ? dayBoundary(range.to, true) : Infinity;
  return tasks.filter((t) => intersects(t, from, to) || (t.subtasks || []).some((s) => intersects(s, from, to)));
}

/* ------------------------------------------------------------------ */
/* Part 2: building the Markdown text                                  */
/* ------------------------------------------------------------------ */

// Make text safe for ONE line: newlines and extra spaces become single spaces.
const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

// "2026-12-04" from a saved ISO timestamp (in YOUR time zone).
const dayOf = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const STATUS_WORDS = { todo: 'To do', doing: 'In progress', done: 'Done' };

/**
 * Turn tasks into Markdown text.
 *   tasks   = the tasks to include
 *   options = { range, source }
 *             range  = null or { from, to } (only used for the heading text)
 *             source = 'database' or 'session' (so the file says where it came from)
 */
export function buildMarkdown(tasks, { range = null, source = 'session' } = {}) {
  const now = new Date();
  const lines = [];

  // --- the file's heading ---
  lines.push('# Micro-task Planner');
  lines.push('');
  lines.push(`- **Downloaded:** ${now.toLocaleString()}`);
  lines.push(`- **Came from:** ${source === 'database' ? 'the database' : 'this session (not saved in the database)'}`);
  lines.push(`- **Which tasks:** ${range ? `${range.from || 'the beginning'} to ${range.to || 'the end'}` : 'all of them'}`);
  lines.push(`- **Count:** ${tasks.length} task${tasks.length === 1 ? '' : 's'}`);
  lines.push('');

  // --- one section per task ---
  for (const task of tasks) {
    const p = progressOf(task);
    const subs = task.subtasks || [];

    lines.push('---');
    lines.push('');
    lines.push(`## ${oneLine(task.title)}`);
    lines.push('');
    lines.push(`- **Status:** ${STATUS_WORDS[statusOf(task)]}${p.hasSubs ? ` (${p.done} of ${p.total} micro-steps done)` : ''}`);
    lines.push(`- **When:** ${formatWindow(task)}`);
    lines.push(`- **Priority:** ${formatPriority(task.priority)}`);
    lines.push(`- **Added:** ${dayOf(task.createdAt)}`);
    if (task.description) lines.push(`- **Description:** ${oneLine(task.description)}`);
    if (task.notes) lines.push(`- **Notes:** ${oneLine(task.notes)}`);
    if (task.backup) {
      lines.push(`- **Plan B:** ${task.backup.completed ? '[x]' : '[ ]'} ${oneLine(task.backup.title)}${task.backup.notes ? ` (${oneLine(task.backup.notes)})` : ''}`);
    }

    // --- the micro-steps, as a tick-box list ---
    if (subs.length) {
      lines.push('');
      lines.push('**Micro-steps**');
      lines.push('');
      for (const s of subs) {
        // `- [x]` is a ticked box, `- [ ]` an empty one (many Markdown apps draw real boxes).
        lines.push(`- [${s.completed ? 'x' : ' '}] ${oneLine(s.title)} (${formatWindow(s)}; ${formatPriority(s.priority)})`);
        if (s.description) lines.push(`  - Description: ${oneLine(s.description)}`);
        if (s.notes) lines.push(`  - Notes: ${oneLine(s.notes)}`);
        if (s.backup) {
          lines.push(`  - Plan B: ${s.backup.completed ? '[x]' : '[ ]'} ${oneLine(s.backup.title)}${s.backup.notes ? ` (${oneLine(s.backup.notes)})` : ''}`);
        }
      }
    }
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}

/* ------------------------------------------------------------------ */
/* Part 3: handing the file to the browser                             */
/* ------------------------------------------------------------------ */

/**
 * Make the browser "download" some text as a file.
 * Trick: build an invisible link that points at the text, click it, remove it.
 */
export function download(filename, content, mime = 'text/markdown') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` }); // the file, in memory
  const url = URL.createObjectURL(blob); // a temporary address for it
  const a = document.createElement('a');
  a.href = url;
  a.download = filename; // `download` tells the browser "save, don't open"
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // free the memory a moment later
}

// "micro-task-planner-2026-12-04.md"
export function exportFilename(ext = 'md', now = new Date()) {
  return `micro-task-planner-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.${ext}`;
}
