// =====================================================================
// ExportDialog.jsx  --  THE "DOWNLOAD" WINDOW
// =====================================================================
// MAIN IDEA: pick all tasks or a date range, press Download, get ONE
// simple Markdown (.md) file. Nothing is sent anywhere; the file is
// built right here in your browser.
//
// The list inside is LIVE: you can still tick or delete tasks here, and
// those changes go to wherever tasks are stored (database or session).

import { useMemo, useState } from 'react';
import { FiCalendar, FiCheck, FiDownload, FiX } from 'react-icons/fi';
import { buildMarkdown, download, exportFilename, tasksInRange } from '../lib/exporters.js';
import { progressOf } from '../lib/derive.js';
import { formatWindow, todayIso } from '../lib/format.js';
import { CheckBox, DeleteButton } from './Bits.jsx';

export default function ExportDialog({ tasks, canWrite, handlers, source, onClose }) {
  const [scope, setScope] = useState('all'); // 'all' | 'range'
  const [range, setRange] = useState({ from: todayIso(), to: todayIso() });

  // Only use the range when "A date range" is chosen.
  const activeRange = scope === 'range' ? range : null;

  // Which tasks end up in the file? Recomputed when tasks or the range change.
  const included = useMemo(() => tasksInRange(tasks, activeRange), [tasks, scope, range]); // eslint-disable-line react-hooks/exhaustive-deps

  // "From" after "To" makes no sense.
  const rangeBad = scope === 'range' && range.from && range.to && range.from > range.to;

  const go = () => download(exportFilename('md'), buildMarkdown(included, { range: activeRange, source }));

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal__sheet" role="dialog" aria-modal="true" aria-label="Download your tasks">
        <header className="modal__head">
          <h2>Download your tasks</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        </header>

        <div className="modal__body">
          <div className="field">
            <span>Which tasks?</span>
            <div className="segmented">
              <button type="button" className={scope === 'all' ? 'is-on' : ''} onClick={() => setScope('all')}>All of them</button>
              <button type="button" className={scope === 'range' ? 'is-on' : ''} onClick={() => setScope('range')}>A date range</button>
            </div>
          </div>

          {scope === 'range' && (
            <div className="export-range">
              <label className="field">
                <span><FiCalendar aria-hidden="true" /> From</span>
                <input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
              </label>
              <label className="field">
                <span><FiCalendar aria-hidden="true" /> To</span>
                <input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
              </label>
              {rangeBad && <p className="form-errors" role="alert">“From” must be on or before “To”.</p>}
            </div>
          )}

          <p className="field__hint">
            You get one simple <b>.md</b> (Markdown) file. Any text editor can open it. Tasks without dates are only included when you pick “All of them”.
          </p>

          <section className="export-list" aria-label="Tasks in this download">
            <h3>{included.length} {included.length === 1 ? 'task' : 'tasks'} in this download</h3>
            <p className="field__hint">You can still tick or delete things right here before (or after) downloading.</p>
            <ul>
              {included.map((t) => {
                const p = progressOf(t);
                return (
                  <li key={t.id} className={p.percent === 100 ? 'is-done' : ''}>
                    {p.hasSubs ? (
                      <span className="export-list__pct">{p.percent}%</span>
                    ) : (
                      <CheckBox checked={t.completed} disabled={!canWrite} onChange={() => handlers.toggleTask(t)} label={`Mark “${t.title}” as ${t.completed ? 'not done' : 'done'}`} />
                    )}
                    <span className="export-list__title">{t.title}</span>
                    <span className="export-list__when">{formatWindow(t)}</span>
                    <DeleteButton label={`Delete “${t.title}”`} onConfirm={() => handlers.removeTask(t.id)} />
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <footer className="modal__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            <FiCheck aria-hidden="true" /> Done
          </button>
          <button type="button" className="btn btn--primary" onClick={go} disabled={rangeBad || included.length === 0}>
            <FiDownload aria-hidden="true" /> Download .md
          </button>
        </footer>
      </div>
    </div>
  );
}
