// =====================================================================
// StorageBar.jsx  --  THE "USE DATABASE" / "SESSION ONLY" TABS
// =====================================================================
//
// MAIN IDEA (remember this!):
//   This little bar is the ONLY switch that decides where tasks go.
//
//     [ Use database ]  -> every add / edit / delete is done in MongoDB
//     [ Session only ]  -> every add / edit / delete stays in this page.
//                          The database is NOT contacted at all.
//
// The sentence next to the tabs always tells you the truth about what is
// happening, including a "receipt" after each change in database mode.

import { FiCheckCircle, FiCpu, FiDatabase, FiRefreshCw, FiSettings } from 'react-icons/fi';
import { MAX_TASKS } from '@shared/rules.js';

// "3:42 PM" from a Date.
const clock = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function StorageBar({ store, onOpenSettings }) {
  const { mode, setMode, dbReady, counts, receipt, reload, loading } = store;
  const onDatabase = mode === 'database';

  // Get close to the limit? Turn the counter amber (90% or more).
  const nearLimit = counts.tasks >= MAX_TASKS * 0.9;

  // Decide the sentence to show. One clear message at a time.
  let line;
  if (!onDatabase) {
    line = (
      <>
        <b>Session only.</b> Changes stay in this page and <b>nothing is sent to the database</b>. Reload the page and they are gone, so download first.
      </>
    );
  } else if (loading) {
    line = <>Reading your tasks from the database…</>;
  } else if (!dbReady) {
    line = <><b>Database not ready.</b> Read the message below.</>;
  } else {
    line = (
      <>
        <b className={nearLimit ? 'is-near' : ''}>
          {counts.tasks.toLocaleString('en-US')} of {MAX_TASKS.toLocaleString('en-US')} tasks
        </b>{' '}
        in the database
        {receipt ? (
          <>
            {' '}· <FiCheckCircle aria-hidden="true" className="storebar__ok" /> <b>{receipt.text}</b>. The database confirmed it at {clock(receipt.at)}.
          </>
        ) : (
          <> · loaded from the database just now.</>
        )}
      </>
    );
  }

  return (
    <section className={`storebar ${onDatabase ? 'is-db' : 'is-session'}`} aria-label="Where your tasks are saved">
      <div className="segmented" role="tablist" aria-label="Where to keep tasks">
        <button type="button" role="tab" aria-selected={onDatabase} className={onDatabase ? 'is-on' : ''} onClick={() => setMode('database')}>
          <FiDatabase aria-hidden="true" /> Use database
        </button>
        <button type="button" role="tab" aria-selected={!onDatabase} className={!onDatabase ? 'is-on' : ''} onClick={() => setMode('memory')}>
          <FiCpu aria-hidden="true" /> Session only
        </button>
      </div>

      <p className="storebar__line" role="status">{line}</p>

      {onDatabase && (
        <div className="storebar__buttons">
          {/* Re-read the database right now (shows changes made in another browser). */}
          <button type="button" className="btn btn--tiny" onClick={reload} disabled={loading}>
            <FiRefreshCw aria-hidden="true" /> Reload from database
          </button>
          <button type="button" className="btn btn--tiny" onClick={onOpenSettings}>
            <FiSettings aria-hidden="true" /> Settings
          </button>
        </div>
      )}
    </section>
  );
}
