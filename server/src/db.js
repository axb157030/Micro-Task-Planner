// =====================================================================
// server/src/db.js  --  THE PHONE LINE TO MONGODB
// =====================================================================
//
// MAIN IDEA: this file opens and keeps ONE connection to MongoDB, and
// answers two questions for the rest of the server:
//   - "Is the database reachable, and do the collections exist?"  -> status()
//   - "Give me the tasks / subtasks collections."                -> collections()
//
// Vocabulary:
//   database    = the whole filing cabinet
//   collection  = one drawer in it (we have two: "tasks" and "subtasks")
//   document    = one folder in a drawer (one task = one document)

import { MongoClient } from 'mongodb';

// Names may only use letters, numbers, "_" and "-" (blocks sneaky input).
const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;

// SAFETY: the server will only ever connect to these local hosts.
// Without this list, someone could point your server at any machine.
const allowedHosts = (process.env.ALLOWED_MONGO_HOSTS || 'mongo,localhost,127.0.0.1,host.docker.internal')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

// Default settings. They come from environment variables (see docker-compose.yml)
// or fall back to the plain values after `||`.
const defaults = {
  host: process.env.MONGO_HOST || 'localhost',
  port: Number(process.env.MONGO_PORT || 27017),
  dbName: process.env.DB_NAME || 'microtask_planner',
  tasksCollection: process.env.TASKS_COLLECTION || 'tasks',
  subtasksCollection: process.env.SUBTASKS_COLLECTION || 'subtasks',
};

let config = { ...defaults }; // the settings currently in use
let client = null; // the open connection (null = not connected yet)

const uriFor = (c) => `mongodb://${c.host}:${c.port}`;

/** Check settings typed in the Settings dialog. Local databases only, no passwords. */
export function validateConfig(input) {
  const errors = [];
  const c = {
    host: String(input.host ?? '').trim(),
    port: Number(input.port),
    dbName: String(input.dbName ?? '').trim(),
    tasksCollection: String(input.tasksCollection ?? '').trim(),
    subtasksCollection: String(input.subtasksCollection ?? '').trim(),
  };
  if (!allowedHosts.includes(c.host)) {
    errors.push(`Host must be one of: ${allowedHosts.join(', ')} (local databases only).`);
  }
  if (!Number.isInteger(c.port) || c.port < 1 || c.port > 65535) errors.push('Port must be 1 to 65535.');
  for (const [key, label] of [['dbName', 'Database name'], ['tasksCollection', 'Tasks collection name'], ['subtasksCollection', 'Subtasks collection name']]) {
    if (!NAME_RE.test(c[key])) errors.push(`${label} may only use letters, numbers, "_" and "-" (max 64).`);
  }
  if (c.tasksCollection && c.tasksCollection === c.subtasksCollection) {
    errors.push('Tasks and subtasks need different collection names.');
  }
  return { config: c, errors };
}

// Open a connection and prove it works with a "ping".
async function open(c) {
  // Give up after 2.5 seconds instead of hanging forever.
  const next = new MongoClient(uriFor(c), { serverSelectionTimeoutMS: 2500 });
  await next.connect();
  await next.db(c.dbName).command({ ping: 1 });
  return next;
}

/** Try the new settings FIRST. Only switch over if they work (so a typo can't break a working setup). */
export async function useConfig(c) {
  const next = await open(c);
  const previous = client;
  client = next;
  config = c;
  if (previous) previous.close().catch(() => {});
}

// Reuse the open connection, or open one if we don't have it yet.
async function ensureClient() {
  if (!client) client = await open(config);
  return client;
}

const publicConfig = () => ({ ...config });

/** Is MongoDB reachable? Do both collections exist? Used by the app on every "Use database" click. */
export async function status() {
  try {
    const c = await ensureClient();
    const db = c.db(config.dbName);
    const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((x) => x.name);
    return {
      connected: true,
      config: publicConfig(),
      collections: {
        tasks: names.includes(config.tasksCollection),
        subtasks: names.includes(config.subtasksCollection),
      },
    };
  } catch (err) {
    // Something failed: forget the broken connection so the next call retries fresh.
    if (client) {
      client.close().catch(() => {});
      client = null;
    }
    return {
      connected: false,
      config: publicConfig(),
      collections: { tasks: false, subtasks: false },
      error: `Cannot reach MongoDB at ${config.host}:${config.port}.`,
    };
  }
}

/** Create whichever collections are missing, plus indexes. NEVER touches existing data. */
export async function ensureSchema() {
  const c = await ensureClient();
  const db = c.db(config.dbName);
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((x) => x.name));
  for (const name of [config.tasksCollection, config.subtasksCollection]) {
    if (!existing.has(name)) await db.createCollection(name);
  }
  // An index is like the index at the back of a book: it makes lookups fast.
  await db.collection(config.tasksCollection).createIndex({ createdAt: 1 });
  await db.collection(config.subtasksCollection).createIndex({ taskId: 1, createdAt: 1 });
}

/** The two drawers (collections) that routes.js reads from and writes to. */
export async function collections() {
  const c = await ensureClient();
  const db = c.db(config.dbName);
  return { tasks: db.collection(config.tasksCollection), subtasks: db.collection(config.subtasksCollection) };
}
