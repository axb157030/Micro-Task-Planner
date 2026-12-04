// =====================================================================
// client/src/lib/api.js  --  THE BROWSER'S MESSENGER TO THE SERVER
// =====================================================================
//
// MAIN IDEA: these functions send messages to the server (which talks to MongoDB).
// They are ONLY called while the "Use database" tab is on.
// In "Session only" mode this file is never used for tasks.
//
// Nothing is kept in the browser: no localStorage, no cookies, no IndexedDB.

// An error with extra info, so the screen can show a friendly message.
export class ApiError extends Error {
  constructor(message, status = 0, code = 'ERROR', errors = null) {
    super(message);
    this.status = status; // the HTTP number (404 = not found, 409 = conflict ...)
    this.code = code; // a short label like 'NOT_FOUND' or 'LIMIT_REACHED'
    this.errors = errors || [message]; // a list of readable messages
  }
}

// The ONE function that actually sends a message. All the others use it.
async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only throws when the server can't be reached at all.
    throw new ApiError('Cannot reach the planner server. Is it running?', 0, 'NETWORK');
  }
  if (res.status === 204) return null; // 204 = "done", nothing to read (used by DELETE)
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.message || 'Request failed.', res.status, data.code, data.errors);
  return data;
}

// One tiny function per door on the server (see server/src/routes.js).
export const api = {
  status: () => request('/status'), // is the database up?
  setup: () => request('/setup', { method: 'POST' }), // create missing collections
  connect: (config) => request('/connection', { method: 'POST', body: config }), // change port/name

  list: () => request('/tasks'), // READ everything stored in the database
  createTask: (input) => request('/tasks', { method: 'POST', body: input }), // CREATE
  updateTask: (id, patch) => request(`/tasks/${id}`, { method: 'PATCH', body: patch }), // UPDATE
  deleteTask: (id) => request(`/tasks/${id}`, { method: 'DELETE' }), // DELETE (really removes it)

  createSubtask: (taskId, input) => request(`/tasks/${taskId}/subtasks`, { method: 'POST', body: input }),
  updateSubtask: (id, patch) => request(`/subtasks/${id}`, { method: 'PATCH', body: patch }),
  deleteSubtask: (id) => request(`/subtasks/${id}`, { method: 'DELETE' }),
};
