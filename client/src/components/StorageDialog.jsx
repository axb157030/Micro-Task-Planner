// =====================================================================
// StorageDialog.jsx  --  DATABASE SETTINGS WINDOW
// =====================================================================
// MAIN IDEA: choosing database vs. session is done by the tabs in
// StorageBar.jsx. THIS window is only for database housekeeping:
//   - see if the database is connected and the collections exist
//   - copy tasks you made in "Session only" into the database
//   - point the app at a different local port / database name
//
// You only see "move session tasks" while the database tab is on, and
// moving is always YOUR choice (a button). It never happens by itself.

import { useEffect, useState } from 'react';
import { FiServer, FiX } from 'react-icons/fi';

export default function StorageDialog({ store, onClose }) {
  const { mode, dbStatus, dbReady, connect, createCollections, sendSessionToDatabase, sessionCount } = store;
  const cfg = dbStatus?.config;

  // The form starts with the settings the server is using now.
  const [form, setForm] = useState({
    host: cfg?.host ?? 'localhost',
    port: cfg?.port ?? 27017,
    dbName: cfg?.dbName ?? 'microtask_planner',
    tasksCollection: cfg?.tasksCollection ?? 'tasks',
    subtasksCollection: cfg?.subtasksCollection ?? 'subtasks',
  });
  const [errors, setErrors] = useState([]); // problems to show in red
  const [message, setMessage] = useState(''); // good news to show in green
  const [pending, setPending] = useState(0); // session tasks waiting to be moved

  // Count the session tasks (they live in memory, separate from the database).
  useEffect(() => {
    sessionCount().then(setPending);
  }, [sessionCount, mode]);

  // Escape closes the window.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Update some fields of the form, keep the rest.
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const test = async (e) => {
    e.preventDefault(); // don't let the browser reload the page
    setErrors([]);
    setMessage('');
    const r = await connect({ ...form, port: Number(form.port) });
    if (!r.ok) setErrors(r.errors);
    else setMessage('Connected. Check the status line above.');
  };

  const create = async () => {
    const r = await createCollections();
    if (!r.ok) setErrors(r.errors);
    else setMessage('Collections created. You are good to go.');
  };

  const send = async () => {
    setErrors([]);
    setMessage('');
    const r = await sendSessionToDatabase();
    if (!r.ok) setErrors(r.errors);
    if (r.count) setMessage(`Copied ${r.count} task${r.count === 1 ? '' : 's'} into the database.`);
    sessionCount().then(setPending);
  };

  // One plain sentence describing the connection.
  const statusLine = !dbStatus
    ? 'Not checked yet. Click the “Use database” tab first.'
    : !dbStatus.connected
      ? `Not connected (${dbStatus.error || 'unknown'})`
      : dbReady
        ? `Connected · database “${dbStatus.config.dbName}” · collections ready`
        : `Connected, but the collections “${dbStatus.config.tasksCollection}” and/or “${dbStatus.config.subtasksCollection}” don’t exist yet`;

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal__sheet" role="dialog" aria-modal="true" aria-label="Database settings">
        <header className="modal__head">
          <h2>Database settings</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        </header>

        <div className="modal__body">
          <p className={`storage-status${dbReady ? ' is-ok' : ' is-bad'}`}>
            <FiServer aria-hidden="true" /> {statusLine}
          </p>

          {/* Offer to create the two collections if they are missing. */}
          {dbStatus?.connected && !dbReady && (
            <div className="callout">
              <p>These collections are missing. Want me to create them? Existing data is never touched.</p>
              <button type="button" className="btn btn--primary" onClick={create}>Create them automatically</button>
            </div>
          )}

          {/* Copy session tasks into the database (only when YOU press the button). */}
          {mode === 'database' && dbReady && pending > 0 && (
            <div className="callout">
              <p>You have {pending} task{pending === 1 ? '' : 's'} in the session. Copy {pending === 1 ? 'it' : 'them'} into the database?</p>
              <button type="button" className="btn" onClick={send}>Copy to database</button>
            </div>
          )}

          <form className="conn" onSubmit={test}>
            <h3>Use a different local database</h3>
            <div className="conn__grid">
              <label className="field"><span>Host</span><input value={form.host} onChange={(e) => set({ host: e.target.value })} /></label>
              <label className="field"><span>Port</span><input type="number" min="1" max="65535" value={form.port} onChange={(e) => set({ port: e.target.value })} /></label>
              <label className="field"><span>Database</span><input value={form.dbName} onChange={(e) => set({ dbName: e.target.value })} /></label>
              <label className="field"><span>Tasks collection</span><input value={form.tasksCollection} onChange={(e) => set({ tasksCollection: e.target.value })} /></label>
              <label className="field"><span>Subtasks collection</span><input value={form.subtasksCollection} onChange={(e) => set({ subtasksCollection: e.target.value })} /></label>
            </div>
            <small className="field__hint">Only local hosts are allowed (localhost, 127.0.0.1, mongo, host.docker.internal). No passwords are needed or stored.</small>
            <button type="submit" className="btn">Test and use these settings</button>
          </form>

          {message && <p className="form-ok" role="status">{message}</p>}
          {errors.length > 0 && (
            <ul className="form-errors" role="alert">
              {errors.map((m) => (<li key={m}>{m}</li>))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
