// =====================================================================
// client/src/lib/memoryStore.js  --  "SESSION ONLY" STORAGE
// =====================================================================
//
// MAIN IDEA (remember this!):
//   Session-only tasks live in a plain JavaScript variable inside this page.
//   - They are NOT in the database.
//   - They are NOT in localStorage, cookies, or anywhere else in your browser.
//   - Reload or close the tab and they are GONE. (Download first to keep them.)
//
// This store has the SAME method names as api.js (list, createTask, ...), so
// the rest of the app doesn't care which one it is talking to. That trick is
// called an "interface": same buttons, different machine inside.
//
// It also uses the same rulebook (shared/rules.js), so both modes behave alike.

import {
  childrenOutsideParent,
  subtaskLimitError,
  taskLimitError,
  validateItem,
} from '@shared/rules.js';
import { ApiError } from './api.js';

// Make a unique id. `crypto.randomUUID` is best; the fallback is for old browsers.
const uid = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// Fields a user may change (same list the server uses).
const EDITABLE = ['title', 'description', 'notes', 'priority', 'start', 'due', 'completed', 'backup'];

// Copy only the listed keys from an object.
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj && k in obj).map((k) => [k, obj[k]]));

// Throw a "your input is wrong" error carrying the list of messages.
const fail = (errors) => {
  throw new ApiError(errors[0], 400, 'INVALID', errors);
};

// A deep copy. We hand out COPIES so the screen can never accidentally
// change our stored data without going through the proper methods.
const clone = (x) => JSON.parse(JSON.stringify(x));

export function createMemoryStore() {
  // The actual storage: two plain lists. This is the "session memory".
  let tasks = [];
  let subtasks = [];

  // Every item needs a unique, ever-increasing creation time so
  // "as I added them" order is stable. Adding `tick` keeps them distinct.
  let tick = 0;
  const stamp = () => new Date(Date.now() + tick++).toISOString();

  // Tasks with their micro-steps attached (same shape the server returns).
  const view = () =>
    clone(tasks.map((t) => ({ ...t, subtasks: subtasks.filter((s) => s.taskId === t.id) })));

  return {
    // READ
    async list() {
      return view();
    },

    // CREATE a task (with optional micro-steps sent along)
    async createTask(input) {
      const { subtasks: drafts = [], ...rest } = input || {};
      const { value, errors } = validateItem(rest, { fill: true });
      const subValues = drafts.map((raw, i) => {
        const r = validateItem(raw, { parent: value, fill: true });
        r.errors.forEach((e) => errors.push(`Micro-step ${i + 1}: ${e}`));
        return r.value;
      });
      // Same limits as the real database.
      const full = taskLimitError(tasks.length, 1) || subtaskLimitError(0, drafts.length);
      if (full) errors.push(full);
      if (errors.length) fail(errors);

      const task = { id: uid(), ...value, createdAt: stamp() };
      tasks.push(task);
      subValues.forEach((v) => subtasks.push({ id: uid(), taskId: task.id, ...v, createdAt: stamp() }));
      return clone(task);
    },

    // UPDATE a task
    async updateTask(id, patch) {
      const i = tasks.findIndex((t) => t.id === id);
      if (i < 0) throw new ApiError('Task not found.', 404, 'NOT_FOUND');
      const { id: _id, createdAt, subtasks: _s, ...current } = tasks[i];
      // old task + allowed changes = new task, then check the new one
      const { value, errors } = validateItem({ ...current, ...pick(patch, EDITABLE) }, { fill: true });
      if (!errors.length) {
        const outside = childrenOutsideParent(value, subtasks.filter((s) => s.taskId === id));
        if (outside.length) {
          errors.push(`These micro-steps would fall outside the new dates: ${outside.map((k) => k.title).join(', ')}.`);
        }
      }
      if (errors.length) fail(errors);
      tasks[i] = { id, createdAt, ...value };
      return clone(tasks[i]);
    },

    // DELETE a task and its micro-steps. `filter` keeps everything EXCEPT the match.
    async deleteTask(id) {
      tasks = tasks.filter((t) => t.id !== id);
      subtasks = subtasks.filter((s) => s.taskId !== id);
      return null;
    },

    // CREATE a micro-step
    async createSubtask(taskId, input) {
      const parent = tasks.find((t) => t.id === taskId);
      if (!parent) throw new ApiError('Task not found.', 404, 'NOT_FOUND');
      const { value, errors } = validateItem(input, { parent, fill: true });
      const full = subtaskLimitError(subtasks.filter((s) => s.taskId === taskId).length, 1);
      if (full) errors.push(full);
      if (errors.length) fail(errors);
      const sub = { id: uid(), taskId, ...value, createdAt: stamp() };
      subtasks.push(sub);
      return clone(sub);
    },

    // UPDATE a micro-step
    async updateSubtask(id, patch) {
      const i = subtasks.findIndex((s) => s.id === id);
      if (i < 0) throw new ApiError('Micro-step not found.', 404, 'NOT_FOUND');
      const { id: _id, taskId, createdAt, ...current } = subtasks[i];
      const parent = tasks.find((t) => t.id === taskId);
      const { value, errors } = validateItem({ ...current, ...pick(patch, EDITABLE) }, { parent, fill: true });
      if (errors.length) fail(errors);
      subtasks[i] = { id, taskId, createdAt, ...value };
      return clone(subtasks[i]);
    },

    // DELETE a micro-step
    async deleteSubtask(id) {
      subtasks = subtasks.filter((s) => s.id !== id);
      return null;
    },
  };
}
