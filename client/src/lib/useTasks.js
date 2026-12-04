// =====================================================================
// client/src/lib/useTasks.js  --  THE BRAIN OF THE APP (all task data)
// =====================================================================
//
// MAIN IDEAS (remember these!):
//
//   1. There are TWO places tasks can live, chosen by the tab at the top:
//        "Use database"  -> tasks live in MongoDB (api.js talks to it)
//        "Session only"  -> tasks live in this page's memory (memoryStore.js)
//
//   2. The app STARTS in "Session only". Nothing touches the database until
//      you click "Use database". Switching back to "Session only" STOPS all
//      database traffic: add, edit and delete then change memory only.
//
//   3. The screen NEVER shows what it THINKS happened. After every change in
//      database mode, we ask the database for the full list again and show
//      THAT. So if a deleted task disappears, it is because the database
//      itself no longer has it. That is your proof.
//
// A "hook" (a function starting with `use`) is React's way to share
// state and behavior between components. App.jsx calls useTasks() once.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api.js';
import { createMemoryStore } from './memoryStore.js';

// The database is "ready" when it's reachable AND both collections exist.
const dbIsReady = (s) => !!s?.connected && s.collections.tasks && s.collections.subtasks;

export function useTasks() {
  // The session store is created ONCE and kept for the life of the page.
  // (`useRef` = a box that survives re-renders without causing one.)
  const memory = useRef(null);
  if (!memory.current) memory.current = createMemoryStore();

  // ---- state: values React remembers; changing them redraws the screen ----
  const [mode, setModeState] = useState('memory'); // 'memory' (session) | 'database'
  const [dbStatus, setDbStatus] = useState(null); // answer from GET /api/status
  const [tasks, setTasks] = useState([]); // the tasks being shown right now
  const [loading, setLoading] = useState(false); // true while reading the database
  const [notice, setNotice] = useState(null); // a message banner
  const [receipt, setReceipt] = useState(null); // "what the database last confirmed"

  // Two refs used to avoid mix-ups when things happen quickly:
  const modeRef = useRef(mode); // always the CURRENT mode, even inside old callbacks
  modeRef.current = mode;
  const loadCounter = useRef(0); // each read gets a number; only the newest read may update the screen

  const dbReady = dbIsReady(dbStatus);
  // You may add/edit/delete in session mode always, and in database mode only when the DB is ready.
  const canWrite = mode === 'memory' || dbReady;
  // Which machine do we talk to right now?
  const store = mode === 'database' ? api : memory.current;

  // Live counts for the UI (computed from what is on screen).
  const counts = useMemo(
    () => ({ tasks: tasks.length, steps: tasks.reduce((n, t) => n + (t.subtasks?.length || 0), 0) }),
    [tasks],
  );

  // ---------------------------------------------------------------
  // Asking the server "is the database OK?"
  // ---------------------------------------------------------------
  const refreshStatus = useCallback(async () => {
    try {
      const s = await api.status();
      setDbStatus(s);
      return s;
    } catch {
      // The server itself isn't answering.
      const s = { connected: false, collections: { tasks: false, subtasks: false }, error: 'Cannot reach the planner server.' };
      setDbStatus(s);
      return s;
    }
  }, []);

  // ---------------------------------------------------------------
  // load(): fill the screen with the right tasks for a mode
  // ---------------------------------------------------------------
  // `quiet` = don't show the "loading" text (used for background refreshes).
  const load = useCallback(
    async (m, { quiet = false } = {}) => {
      const ticket = (loadCounter.current += 1);
      const isOld = () => ticket !== loadCounter.current; // a newer read started, so ignore this one

      if (m === 'memory') {
        const list = await memory.current.list();
        if (!isOld()) {
          setTasks(list);
          setLoading(false);
        }
        return;
      }

      // database mode
      if (!quiet) setLoading(true);
      try {
        const s = await refreshStatus();
        if (isOld()) return;
        if (!dbIsReady(s)) {
          setTasks([]); // nothing to show; the banner explains the problem
          return;
        }
        const list = await api.list(); // <-- the REAL tasks, straight from MongoDB
        if (isOld()) return;
        setTasks(list);
      } catch (err) {
        if (!isOld()) {
          setNotice(err.message);
          setTasks([]);
          refreshStatus();
        }
      } finally {
        if (!isOld()) setLoading(false);
      }
    },
    [refreshStatus],
  );

  // ---------------------------------------------------------------
  // Switching tabs
  // ---------------------------------------------------------------
  const setMode = (next) => {
    if (next === modeRef.current) return;
    modeRef.current = next;
    setModeState(next);
    setNotice(null);
    setReceipt(null);
    setTasks([]); // never show session tasks under the database tab (or the reverse)
    load(next); // database tab: fetch from MongoDB. session tab: show memory.
  };

  // While the database tab is open, re-read the database whenever you come back
  // to this browser tab. That is how changes made in ANOTHER browser show up.
  useEffect(() => {
    if (mode !== 'database') return undefined;
    const onVisible = () => {
      if (document.visibilityState === 'visible') load('database', { quiet: true });
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [mode, load]);

  // ---------------------------------------------------------------
  // run(): do ONE change, then re-read, then report
  // ---------------------------------------------------------------
  //   fn       = the actual change (for example: () => store.deleteTask(id))
  //   doneText = words for the receipt, like "Task deleted"
  const run = async (fn, doneText) => {
    if (mode === 'database' && !dbReady) {
      return { ok: false, errors: ['The database is not ready yet. Read the message at the top of the page.'] };
    }
    const startedIn = mode;
    try {
      await fn(); // 1) make the change (in the database OR in memory, never both)

      const ticket = (loadCounter.current += 1); // 2) invalidate any older read
      const list = await store.list(); // 3) READ BACK what is really stored
      if (modeRef.current !== startedIn) return { ok: true }; // you switched tabs meanwhile
      if (ticket === loadCounter.current) setTasks(list);

      // 4) the receipt: only database mode gets one, because only it talks to the database
      if (startedIn === 'database') setReceipt({ text: doneText, at: new Date() });
      return { ok: true };
    } catch (err) {
      if (['SCHEMA_MISSING', 'DB_DOWN', 'NETWORK'].includes(err.code)) refreshStatus();
      if (err.code === 'NOT_FOUND' && startedIn === 'database') {
        // Someone (maybe you, in another browser) already deleted it. Show the truth.
        load('database', { quiet: true });
        return {
          ok: false,
          errors: ['That item is no longer in the database (it may have been deleted in another browser). The list was refreshed.'],
        };
      }
      return { ok: false, errors: err.errors || [err.message] };
    }
  };

  // ---------------------------------------------------------------
  // The actions the screen can call. Each one is just run() + a change.
  // The same names work in BOTH modes because both stores share one interface.
  // ---------------------------------------------------------------
  const actions = {
    addTask: (input) => run(() => store.createTask(input), 'Task added'),
    editTask: (id, patch) => run(() => store.updateTask(id, patch), 'Task edited'),
    removeTask: (id) => run(() => store.deleteTask(id), 'Task deleted'),
    addSubtask: (taskId, input) => run(() => store.createSubtask(taskId, input), 'Micro-step added'),
    editSubtask: (id, patch) => run(() => store.updateSubtask(id, patch), 'Micro-step edited'),
    removeSubtask: (id) => run(() => store.deleteSubtask(id), 'Micro-step deleted'),
    // Ticking a box is just an edit of the "completed" field.
    toggleTask: (task) => run(() => store.updateTask(task.id, { completed: !task.completed }), 'Task updated'),
    toggleSubtask: (sub) => run(() => store.updateSubtask(sub.id, { completed: !sub.completed }), 'Micro-step updated'),
    toggleBackupOfTask: (task) =>
      run(() => store.updateTask(task.id, { backup: { ...task.backup, completed: !task.backup.completed } }), 'Backup updated'),
    toggleBackupOfSubtask: (sub) =>
      run(() => store.updateSubtask(sub.id, { backup: { ...sub.backup, completed: !sub.backup.completed } }), 'Backup updated'),
  };

  // ---------------------------------------------------------------
  // Database setup helpers (used by the banner and the Settings dialog)
  // ---------------------------------------------------------------
  const createCollections = async () => {
    try {
      setDbStatus(await api.setup());
      await load('database'); // now that the drawers exist, read them
      return { ok: true };
    } catch (err) {
      return { ok: false, errors: err.errors || [err.message] };
    }
  };

  const connect = async (config) => {
    try {
      setDbStatus(await api.connect(config));
      if (modeRef.current === 'database') await load('database');
      return { ok: true };
    } catch (err) {
      return { ok: false, errors: err.errors || [err.message] };
    }
  };

  /** Copy session tasks into the database, one by one. Each one leaves the session only AFTER the database accepted it. */
  const sendSessionToDatabase = async () => {
    let moved = 0;
    try {
      const mine = await memory.current.list();
      for (const t of mine) {
        const { id, createdAt, subtasks, ...rest } = t; // drop ids; the database makes its own
        // eslint-disable-next-line no-await-in-loop
        await api.createTask({ ...rest, subtasks: subtasks.map(({ id: _i, taskId, createdAt: _c, ...s }) => s) });
        // eslint-disable-next-line no-await-in-loop
        await memory.current.deleteTask(id);
        moved += 1;
      }
      await load('database', { quiet: true });
      setReceipt({ text: `${moved} session task${moved === 1 ? '' : 's'} copied`, at: new Date() });
      return { ok: true, count: moved };
    } catch (err) {
      await load('database', { quiet: true }); // show whatever DID make it across
      return { ok: false, count: moved, errors: err.errors || [err.message] };
    }
  };

  // How many tasks are waiting in session memory? (even while the database tab is open)
  const sessionCount = useCallback(async () => (await memory.current.list()).length, []);

  return {
    mode, setMode, dbStatus, dbReady, canWrite, tasks, counts, loading, notice, setNotice, receipt,
    reload: () => load('database'),
    refreshStatus, createCollections, connect, sendSessionToDatabase, sessionCount, ...actions,
  };
}
