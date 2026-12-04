// =====================================================================
// StatusBanner.jsx  --  THE "SOMETHING IS WRONG" MESSAGE BAR
// =====================================================================
// MAIN IDEA: when the database tab is on but the database isn't usable,
// say so in plain words AND offer a button that fixes it.
//   - collections missing  -> "Create them automatically"
//   - database not running -> "Try again", "Change port or name", or go Session only
// It also shows one-off notices (like "that item was already deleted").

import { useState } from 'react';
import { FiAlertTriangle, FiDatabase, FiX } from 'react-icons/fi';

export default function StatusBanner({ store, onOpenSettings }) {
  const { mode, dbStatus, dbReady, createCollections, setMode, notice, setNotice, loading } = store;
  const [problem, setProblem] = useState(null); // an error from the "create" button

  const create = async () => {
    const r = await createCollections();
    setProblem(r.ok ? null : r.errors[0]);
  };

  // Don't flash a warning while we're still asking the database.
  if (mode === 'database' && loading) return null;

  // Case 1: connected, but the two collections (drawers) are missing.
  if (mode === 'database' && dbStatus && dbStatus.connected && !dbReady) {
    const { tasksCollection, subtasksCollection, dbName } = dbStatus.config;
    return (
      <div className="banner banner--warn" role="alert">
        <FiAlertTriangle aria-hidden="true" />
        <p>
          <b>The task collections don’t exist yet.</b> I couldn’t find “{tasksCollection}” and “{subtasksCollection}” in the database “{dbName}”.
          {problem && <em> {problem}</em>}
        </p>
        <div className="banner__actions">
          <button type="button" className="btn btn--primary btn--tiny" onClick={create}>Create them automatically</button>
          <button type="button" className="btn btn--tiny" onClick={onOpenSettings}>Use other names or port</button>
          <button type="button" className="btn btn--tiny" onClick={() => setMode('memory')}>Session only</button>
        </div>
      </div>
    );
  }

  // Case 2: can't reach the database at all.
  if (mode === 'database' && dbStatus && !dbStatus.connected) {
    return (
      <div className="banner banner--warn" role="alert">
        <FiDatabase aria-hidden="true" />
        <p><b>Can’t reach the database.</b> {dbStatus.error} Start it with <code>docker compose up</code>.</p>
        <div className="banner__actions">
          <button type="button" className="btn btn--tiny" onClick={store.reload}>Try again</button>
          <button type="button" className="btn btn--tiny" onClick={onOpenSettings}>Change port or name</button>
          <button type="button" className="btn btn--tiny" onClick={() => setMode('memory')}>Session only</button>
        </div>
      </div>
    );
  }

  // Case 3: a simple notice the user can dismiss.
  if (notice) {
    return (
      <div className="banner banner--info" role="status">
        <FiDatabase aria-hidden="true" />
        <p>{notice}</p>
        <button type="button" className="icon-btn" onClick={() => setNotice(null)} aria-label="Dismiss">
          <FiX />
        </button>
      </div>
    );
  }

  return null; // all good: show nothing
}
