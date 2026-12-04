// =====================================================================
// ItemModal.jsx  --  THE "NEW / EDIT" WINDOW
// =====================================================================
// MAIN IDEA: when you press Save, three things happen in order:
//   1. CHECK   the browser checks with the shared rulebook (instant red messages).
//   2. SEND    onSubmit() runs the real add/edit (database OR session memory).
//   3. CLOSE   if it worked, the window closes; if not, errors stay on screen.
// The server checks AGAIN, because a browser can never be fully trusted.

import { useEffect, useState } from 'react';
import { FiPlus, FiSave, FiTrash2, FiX } from 'react-icons/fi';
import { findOverlaps, validateItem } from '@shared/rules.js';
import ItemFields, { fromForm, toForm } from './ItemFields.jsx';

/**
 * One dialog for creating/editing a task or a micro-step.
 *  kind:     'task' | 'subtask'
 *  parent:   (subtask only) the task it belongs to
 *  initial:  the item being edited, or undefined when creating
 *  siblings: other items at the same level, used for the no-overlap check
 *  onSubmit: (value, draftSubtasks) => Promise<{ok, errors}>
 */
export default function ItemModal({ kind, parent, initial, siblings = [], preventOverlap, onSubmit, onClose }) {
  const editing = !!initial;
  const [form, setForm] = useState(() => toForm(initial));
  const [drafts, setDrafts] = useState([]);
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // "Avoid overlaps": only when the toolbar box is ticked.
  const checkOverlap = (value, others, who) =>
    preventOverlap
      ? findOverlaps(value, others).map((o) => `${who} overlaps with "${o.title}". Move it, or turn off "Avoid overlaps" in the toolbar.`)
      : [];

  // Runs when you press Save / Add.
  const submit = async (e) => {
    e.preventDefault();
    const { value, errors: own } = validateItem(fromForm(form), { parent: kind === 'subtask' ? parent : null, fill: true });
    const problems = [...own, ...checkOverlap(value, siblings.filter((s) => s.id !== initial?.id), 'This item')];

    const draftValues = [];
    drafts.forEach((d, i) => {
      const r = validateItem(fromForm(d.form), { parent: value, fill: true });
      r.errors.forEach((m) => problems.push(`Micro-step ${i + 1}: ${m}`));
      checkOverlap(r.value, draftValues, `Micro-step ${i + 1}`).forEach((m) => problems.push(m));
      draftValues.push(r.value);
    });

    if (problems.length) {
      setErrors(problems);
      return;
    }
    setBusy(true);
    const result = await onSubmit(value, draftValues);
    setBusy(false);
    if (result.ok) onClose();
    else setErrors(result.errors);
  };

  const addDraft = () => setDrafts((d) => [...d, { key: crypto.randomUUID?.() ?? String(Date.now() + d.length), form: toForm() }]);
  const noun = kind === 'task' ? 'task' : 'micro-step';

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal__sheet" onSubmit={submit} role="dialog" aria-modal="true" aria-label={`${editing ? 'Edit' : 'New'} ${noun}`}>
        <header className="modal__head">
          <h2>{editing ? `Edit ${noun}` : `New ${noun}`}</h2>
          {kind === 'subtask' && <p className="modal__sub">Part of “{parent.title}”</p>}
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        </header>

        <div className="modal__body">
          <ItemFields
            form={form}
            onChange={setForm}
            autoFocus
            label={kind === 'task' ? 'Task name' : 'Micro-step name'}
          />

          {kind === 'task' && !editing && (
            <section className="drafts">
              <h3>Micro-steps <small>(optional: add them now, before the card appears)</small></h3>
              {drafts.map((d, i) => (
                <div className="draft" key={d.key}>
                  <div className="draft__num">{i + 1}</div>
                  <ItemFields
                    compact
                    label={`Micro-step ${i + 1}`}
                    form={d.form}
                    onChange={(f) => setDrafts((all) => all.map((x) => (x.key === d.key ? { ...x, form: f } : x)))}
                  />
                  <button type="button" className="icon-btn icon-btn--danger" onClick={() => setDrafts((all) => all.filter((x) => x.key !== d.key))} aria-label={`Remove micro-step ${i + 1}`}>
                    <FiTrash2 />
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn--ghost" onClick={addDraft}>
                <FiPlus aria-hidden="true" /> Add a micro-step
              </button>
            </section>
          )}

          {errors.length > 0 && (
            <ul className="form-errors" role="alert">
              {errors.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </div>

        <footer className="modal__foot">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            <FiSave aria-hidden="true" /> {busy ? 'Saving…' : editing ? 'Save changes' : `Add ${noun}`}
          </button>
        </footer>
      </form>
    </div>
  );
}
