// =====================================================================
// client/src/lib/derive.js  --  FIGURING THINGS OUT FROM TASK DATA
// =====================================================================
// MAIN IDEA: we SAVE only the basics (title, dates, completed...). Things like
// "percent done", "overdue" and "sort order" are CALCULATED here when needed.
// Never save what you can calculate: saved copies can get out of date.

import { nowWall, rankOf, toWall } from '@shared/rules.js';

// A micro-step is done when its box is ticked.
export const isSubDone = (s) => !!s.completed;

// How far along is a task?
//  - with micro-steps: percent of them that are done
//  - without micro-steps: 0% or 100% (just the task's own tick box)
export function progressOf(task) {
  const subs = task.subtasks || [];
  if (!subs.length) return { done: task.completed ? 1 : 0, total: 1, percent: task.completed ? 100 : 0, hasSubs: false };
  const done = subs.filter(isSubDone).length;
  return { done, total: subs.length, percent: Math.round((done / subs.length) * 100), hasSubs: true };
}

// A task is done when it is at 100%.
export const isTaskDone = (task) => progressOf(task).percent === 100;

/** To do / in progress / done, for the board view. */
export function statusOf(task) {
  const { percent } = progressOf(task);
  if (percent === 100) return 'done';
  return percent > 0 ? 'doing' : 'todo';
}

// Start and due dates as ONE comparable number (or null if not set).
export const startOf = (item) => toWall(item.start);
export const dueOf = (item) => toWall(item.due);

// Overdue = has a due date, that moment has passed, and it is not done.
export function isOverdue(item, done) {
  const due = dueOf(item);
  return !done && due != null && due < nowWall();
}

// Compare two items by when they were created (older first).
const byCreated = (a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0);

// Sort a list of items. `order` is "due", "priority", or anything else = as added.
// We copy the list first ([...items]) because .sort() would change the original.
export function sortItems(items, order) {
  const list = [...items];
  if (order === 'due') {
    list.sort((a, b) => {
      const da = dueOf(a) ?? startOf(a);
      const db = dueOf(b) ?? startOf(b);
      if (da == null && db == null) return byCreated(a, b);
      if (da == null) return 1;
      if (db == null) return -1;
      return da - db || byCreated(a, b);
    });
  } else if (order === 'priority') {
    list.sort((a, b) => rankOf(b.priority) - rankOf(a.priority) || byCreated(a, b));
  } else {
    list.sort(byCreated);
  }
  return list;
}

// Sort the tasks AND the micro-steps inside each task the same way.
export function sortTasks(tasks, order) {
  return sortItems(tasks, order).map((t) => ({ ...t, subtasks: sortItems(t.subtasks || [], order) }));
}
