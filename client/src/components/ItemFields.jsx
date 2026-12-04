// =====================================================================
// ItemFields.jsx  --  THE FORM FIELDS FOR A TASK OR MICRO-STEP
// =====================================================================
// MAIN IDEA: one form, two uses (tasks and micro-steps). It is a
// "controlled form": the typed text lives in React state (`form`), and every
// keystroke calls onChange to update it. React is always the single boss
// of what the form contains.

import { FiFlag, FiRotateCcw } from 'react-icons/fi';
import { PRIORITY_WORDS, emptyDate } from '@shared/rules.js';
import DateParts from './DateParts.jsx';

// The form keeps a flat shape (backupOn, backupTitle...). The saved item keeps
// backup as one object. toForm() and fromForm() translate between the two.
/** Form state <-> item shape */
export function toForm(item) {
  return {
    title: item?.title ?? '',
    description: item?.description ?? '',
    notes: item?.notes ?? '',
    priority: item?.priority ?? { mode: 'word', value: 'medium' },
    start: item?.start ?? emptyDate(),
    due: item?.due ?? emptyDate(),
    completed: !!item?.completed,
    backupOn: !!item?.backup,
    backupTitle: item?.backup?.title ?? '',
    backupNotes: item?.backup?.notes ?? '',
    backupCompleted: !!item?.backup?.completed,
  };
}

export function fromForm(f) {
  return {
    title: f.title,
    description: f.description,
    notes: f.notes,
    priority: f.priority,
    start: f.start,
    due: f.due,
    completed: f.completed,
    backup: f.backupOn ? { title: f.backupTitle, notes: f.backupNotes, completed: f.backupCompleted } : null,
  };
}

/**
 * The fields shared by tasks and micro-steps.
 * `compact` keeps only the title visible and tucks the rest into a "more details" fold.
 */
export default function ItemFields({ form, onChange, compact = false, autoFocus = false, label = 'Title' }) {
  // set({ title: "x" }) = "copy the form, change only the title".
    // We never edit `form` directly: React needs a NEW object to notice a change.
  const set = (patch) => onChange({ ...form, ...patch });

  const details = (
    <div className="fields__details">
      <label className="field">
        <span>Description</span>
        <textarea rows={2} value={form.description} onChange={(e) => set({ description: e.target.value })} placeholder="What does done look like?" />
      </label>

      <div className="field field--priority">
        <span>
          <FiFlag aria-hidden="true" /> Priority
        </span>
        <div className="priority-picker">
          <div className="segmented" role="group" aria-label="Priority style">
            <button
              type="button"
              className={form.priority.mode === 'word' ? 'is-on' : ''}
              onClick={() => set({ priority: { mode: 'word', value: 'medium' } })}
            >
              Words
            </button>
            <button
              type="button"
              className={form.priority.mode === 'number' ? 'is-on' : ''}
              onClick={() => set({ priority: { mode: 'number', value: 3 } })}
            >
              Numbers
            </button>
          </div>
          {form.priority.mode === 'word' ? (
            <select value={form.priority.value} onChange={(e) => set({ priority: { mode: 'word', value: e.target.value } })} aria-label="Priority">
              {PRIORITY_WORDS.map((w) => (
                <option key={w} value={w}>
                  {w.charAt(0).toUpperCase() + w.slice(1)}
                </option>
              ))}
            </select>
          ) : (
            <select value={form.priority.value} onChange={(e) => set({ priority: { mode: 'number', value: Number(e.target.value) } })} aria-label="Priority">
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}{n === 1 ? ' (lowest)' : n === 5 ? ' (highest)' : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <DateParts legend="Starts" value={form.start} onChange={(start) => set({ start })} />
      <DateParts legend="Due" value={form.due} onChange={(due) => set({ due })} />

      <label className="field">
        <span>Notes</span>
        <textarea rows={2} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Anything to remember…" />
      </label>

      <div className="backup-box">
        <label className="check">
          <input type="checkbox" checked={form.backupOn} onChange={(e) => set({ backupOn: e.target.checked })} />
          <span>
            <FiRotateCcw aria-hidden="true" /> Add a backup task (Plan B, in case this isn’t done)
          </span>
        </label>
        {form.backupOn && (
          <div className="backup-box__fields">
            <label className="field">
              <span>Backup title</span>
              <input value={form.backupTitle} maxLength={120} onChange={(e) => set({ backupTitle: e.target.value })} placeholder="e.g. Do a 10-minute version instead" />
            </label>
            <label className="field">
              <span>Backup notes</span>
              <textarea rows={2} value={form.backupNotes} onChange={(e) => set({ backupNotes: e.target.value })} />
            </label>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="fields">
      <label className="field field--title">
        <span>{label}</span>
        <input
          value={form.title}
          maxLength={120}
          autoFocus={autoFocus}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="Only the title is required"
        />
      </label>
      {compact ? (
        <details className="fold">
          <summary>More details</summary>
          {details}
        </details>
      ) : (
        details
      )}
    </div>
  );
}
