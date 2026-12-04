// =====================================================================
// server/src/routes.js  --  THE DOORS INTO THE DATABASE
// =====================================================================
//
// MAIN IDEA (remember this!):
//   The browser can NOT talk to MongoDB directly (that would be unsafe).
//   Instead it sends a message to this server, and the server talks to MongoDB.
//
//     Browser  --(HTTP message)-->  Server (this file)  --(query)-->  MongoDB
//
// Each "route" below is one door. A door has a METHOD and a PATH:
//
//     GET    /api/tasks            -> read all tasks
//     POST   /api/tasks            -> create a task
//     PATCH  /api/tasks/:id        -> edit a task
//     DELETE /api/tasks/:id        -> delete a task     <-- this REALLY deletes it
//     POST   /api/tasks/:id/subtasks, PATCH/DELETE /api/subtasks/:id  (micro-steps)
//
// The server only does these when the browser is in "Use database" mode.
// In "Session only" mode the browser never calls these doors at all.

import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import {
  childrenOutsideParent,
  subtaskLimitError,
  taskLimitError,
  validateItem,
} from '../../shared/rules.js';
import { collections, ensureSchema, status, useConfig, validateConfig } from './db.js';

const router = Router();

// Express 4 does not catch errors from async functions by itself.
// `wrap` catches them and hands them to the error handler at the bottom.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// The ONLY fields a client may change. Anything else in a request is ignored.
const EDITABLE = ['title', 'description', 'notes', 'priority', 'start', 'due', 'completed', 'backup'];

// Copy just the listed keys from an object.
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj && k in obj).map((k) => [k, obj[k]]));

// MongoDB calls the id `_id`; the browser calls it `id`. This renames it.
const outward = ({ _id, ...rest }) => ({ id: _id, ...rest });

// An error that knows which HTTP status number to send back (404, 400, 409...).
class HttpError extends Error {
  constructor(code, httpStatus, message, errors) {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
    this.errors = errors;
  }
}
const invalid = (errors) => new HttpError('INVALID', 400, errors[0] || 'Invalid input.', errors);

/* ------------------------------------------------------------------ */
/* Part 1: connection status and setup (no task data here)             */
/* ------------------------------------------------------------------ */

// "Is the database alive, and do my collections exist?"
router.get('/status', wrap(async (_req, res) => res.json(await status())));

// "Please create the missing collections." Never touches existing data.
router.post('/setup', wrap(async (_req, res) => {
  const s = await status();
  if (!s.connected) throw new HttpError('DB_DOWN', 503, s.error);
  await ensureSchema();
  res.json(await status());
}));

// "Use a different local port / database name."
router.post('/connection', wrap(async (req, res) => {
  const { config, errors } = validateConfig(req.body || {});
  if (errors.length) throw invalid(errors);
  try {
    await useConfig(config);
  } catch {
    throw new HttpError('DB_DOWN', 400, `Cannot reach MongoDB at ${config.host}:${config.port}.`);
  }
  res.json(await status());
}));

// SECURITY GATE: every route BELOW this line needs a working database with
// both collections in place. If not, the request stops here with a clear error.
router.use(wrap(async (_req, _res, next) => {
  const s = await status();
  if (!s.connected) throw new HttpError('DB_DOWN', 503, s.error);
  if (!s.collections.tasks || !s.collections.subtasks) {
    throw new HttpError('SCHEMA_MISSING', 409, 'The task collections do not exist yet.');
  }
  next();
}));

/* ------------------------------------------------------------------ */
/* Part 2: tasks                                                       */
/* ------------------------------------------------------------------ */

// A task plus its micro-steps, shaped the way the browser wants it.
async function withSubtasks(taskDoc) {
  const { subtasks } = await collections();
  const subs = await subtasks.find({ taskId: taskDoc._id }).sort({ createdAt: 1 }).toArray();
  return { ...outward(taskDoc), subtasks: subs.map(outward) };
}

// READ: send back EVERY task that is currently in the database.
// This is what makes tasks appear again in a different browser:
// the browser asks, and the database answers with what is really stored.
router.get('/tasks', wrap(async (_req, res) => {
  const { tasks, subtasks } = await collections();
  // Two queries at once, then glue them together here (faster than one per task).
  const [taskDocs, subDocs] = await Promise.all([
    tasks.find({}).sort({ createdAt: 1 }).toArray(),
    subtasks.find({}).sort({ createdAt: 1 }).toArray(),
  ]);
  // Group micro-steps by the task they belong to.
  const byTask = new Map();
  for (const s of subDocs) {
    if (!byTask.has(s.taskId)) byTask.set(s.taskId, []);
    byTask.get(s.taskId).push(outward(s));
  }
  res.json(taskDocs.map((t) => ({ ...outward(t), subtasks: byTask.get(t._id) || [] })));
}));

// CREATE a task (optionally with micro-steps sent along with it).
router.post('/tasks', wrap(async (req, res) => {
  const { subtasks: draftSubs = [], ...rest } = req.body || {};

  // 1) Check the task and every micro-step with the shared rulebook.
  const { value, errors } = validateItem(rest);
  if (!Array.isArray(draftSubs)) errors.push('Subtasks must be a list.');
  const subValues = [];
  if (Array.isArray(draftSubs)) {
    draftSubs.forEach((raw, i) => {
      const r = validateItem(raw, { parent: value });
      r.errors.forEach((e) => errors.push(`Micro-step ${i + 1}: ${e}`));
      subValues.push(r.value);
    });
    const tooMany = subtaskLimitError(0, draftSubs.length);
    if (tooMany) errors.push(tooMany);
  }
  if (errors.length) throw invalid(errors);

  const { tasks, subtasks } = await collections();

  // 2) THE LIMIT: count what is really in the database, then refuse if full.
  const stored = await tasks.countDocuments({});
  const full = taskLimitError(stored, 1);
  if (full) throw new HttpError('LIMIT_REACHED', 409, full);

  // 3) Save. Each task gets a random unique id and a creation time.
  const now = Date.now();
  const doc = { _id: randomUUID(), ...value, createdAt: new Date(now).toISOString() };
  await tasks.insertOne(doc);
  if (subValues.length) {
    await subtasks.insertMany(
      // `now + i + 1` makes each createdAt a tiny bit later, so the order is kept.
      subValues.map((v, i) => ({ _id: randomUUID(), taskId: doc._id, ...v, createdAt: new Date(now + i + 1).toISOString() })),
    );
  }
  res.status(201).json(await withSubtasks(doc));
}));

// EDIT a task. The browser sends only what changed (a "patch").
router.patch('/tasks/:id', wrap(async (req, res) => {
  const { tasks, subtasks } = await collections();
  const existing = await tasks.findOne({ _id: req.params.id });
  if (!existing) throw new HttpError('NOT_FOUND', 404, 'Task not found.');

  // Old task + the allowed changes = the new task. Then check the new one.
  const { _id, createdAt, ...current } = existing;
  const { value, errors } = validateItem({ ...current, ...pick(req.body, EDITABLE) });
  if (!errors.length) {
    // If the dates moved, do the existing micro-steps still fit inside?
    const kids = await subtasks.find({ taskId: existing._id }).toArray();
    const outside = childrenOutsideParent(value, kids);
    if (outside.length) {
      errors.push(`These micro-steps would fall outside the new dates: ${outside.map((k) => k.title).join(', ')}.`);
    }
  }
  if (errors.length) throw invalid(errors);

  await tasks.updateOne({ _id: existing._id }, { $set: value });
  res.json(await withSubtasks({ _id, createdAt, ...value }));
}));

// DELETE a task. Its micro-steps go too (otherwise they'd be orphans).
// This really removes the documents from MongoDB. The browser does NOT need
// a separate "tell the database" button: this call IS the telling.
router.delete('/tasks/:id', wrap(async (req, res) => {
  const { tasks, subtasks } = await collections();
  await subtasks.deleteMany({ taskId: req.params.id });
  const r = await tasks.deleteOne({ _id: req.params.id });
  // deletedCount = how many documents were actually removed (0 = it wasn't there).
  if (!r.deletedCount) throw new HttpError('NOT_FOUND', 404, 'Task not found.');
  res.status(204).end(); // 204 = "done, nothing to send back"
}));

/* ------------------------------------------------------------------ */
/* Part 3: micro-steps (subtasks)                                      */
/* ------------------------------------------------------------------ */

router.post('/tasks/:id/subtasks', wrap(async (req, res) => {
  const { tasks, subtasks } = await collections();
  const parent = await tasks.findOne({ _id: req.params.id });
  if (!parent) throw new HttpError('NOT_FOUND', 404, 'Task not found.');
  const { value, errors } = validateItem(req.body, { parent });
  if (errors.length) throw invalid(errors);

  // Limit: at most MAX_SUBTASKS_PER_TASK micro-steps inside one task.
  const already = await subtasks.countDocuments({ taskId: parent._id });
  const full = subtaskLimitError(already, 1);
  if (full) throw new HttpError('LIMIT_REACHED', 409, full);

  const doc = { _id: randomUUID(), taskId: parent._id, ...value, createdAt: new Date().toISOString() };
  await subtasks.insertOne(doc);
  res.status(201).json(outward(doc));
}));

router.patch('/subtasks/:id', wrap(async (req, res) => {
  const { tasks, subtasks } = await collections();
  const existing = await subtasks.findOne({ _id: req.params.id });
  if (!existing) throw new HttpError('NOT_FOUND', 404, 'Micro-step not found.');
  const parent = await tasks.findOne({ _id: existing.taskId });
  const { _id, taskId, createdAt, ...current } = existing;
  const { value, errors } = validateItem({ ...current, ...pick(req.body, EDITABLE) }, { parent });
  if (errors.length) throw invalid(errors);
  await subtasks.updateOne({ _id }, { $set: value });
  res.json(outward({ _id, taskId, createdAt, ...value }));
}));

router.delete('/subtasks/:id', wrap(async (req, res) => {
  const { subtasks } = await collections();
  const r = await subtasks.deleteOne({ _id: req.params.id });
  if (!r.deletedCount) throw new HttpError('NOT_FOUND', 404, 'Micro-step not found.');
  res.status(204).end();
}));

/* ------------------------------------------------------------------ */
/* Part 4: error handling (the safety net)                             */
/* ------------------------------------------------------------------ */

// Any error thrown above lands here and becomes a tidy JSON answer.
// The browser reads `code` and `message` and shows them in plain words.
// eslint-disable-next-line no-unused-vars
router.use((err, _req, res, _next) => {
  if (err instanceof HttpError) {
    return res.status(err.httpStatus).json({ code: err.code, message: err.message, errors: err.errors });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'INVALID', message: 'Request body is not valid JSON.' });
  }
  // Unknown problem: log the details for the developer, but tell the
  // browser as little as possible (never leak internals).
  console.error(err);
  return res.status(500).json({ code: 'SERVER_ERROR', message: 'Something went wrong on the server.' });
});

export default router;
