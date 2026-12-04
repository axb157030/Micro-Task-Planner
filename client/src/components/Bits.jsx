// =====================================================================
// Bits.jsx  --  SMALL REUSABLE PIECES
// =====================================================================
// MAIN IDEA: tiny components used all over the app (tick box, priority flag,
// time chip, delete button). Write a piece ONCE, use it in many places.
// That idea is called "reusable components", and it is the heart of React.

import { useEffect, useState } from 'react';
import { FiAlertTriangle, FiCheck, FiClock, FiFlag, FiTrash2 } from 'react-icons/fi';
import { formatPriority, formatWindow, priorityTone } from '../lib/format.js';

/** Round tick box. Animates with a little "stamp" when ticked. */
export function CheckBox({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`tick${checked ? ' is-checked' : ''}`}
      onClick={onChange}
    >
      <FiCheck aria-hidden="true" />
    </button>
  );
}

// A colored flag showing priority (the color comes from priorityTone).
export function PriorityFlag({ priority }) {
  return (
    <span className={`chip chip--priority chip--${priorityTone(priority)}`} title="Priority">
      <FiFlag aria-hidden="true" /> {formatPriority(priority)}
    </span>
  );
}

// A chip showing the task's dates. Turns red and says "overdue" when late.
export function WindowChip({ item, overdue }) {
  return (
    <span className={`chip chip--time${overdue ? ' chip--overdue' : ''}`}>
      {overdue ? <FiAlertTriangle aria-hidden="true" /> : <FiClock aria-hidden="true" />} {formatWindow(item)}
      {overdue && <b> · overdue</b>}
    </span>
  );
}

// HOW DELETE WORKS (important!):
//  1st click -> the button turns red and says "Really delete?" (this just
//              changes a little state here; nothing is deleted yet).
//  2nd click -> calls `onConfirm`, which runs store.removeTask(id).
//              In database mode that sends DELETE /api/tasks/:id, MongoDB
//              removes it, and the app re-reads the database to prove it.
//  No second click within 3.5 seconds -> it quietly turns back.
/** Delete needs a second click, so nothing disappears by accident. */
export function DeleteButton({ onConfirm, label }) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);

  return armed ? (
    <button type="button" className="btn btn--tiny btn--danger" onClick={onConfirm} onBlur={() => setArmed(false)} autoFocus>
      <FiTrash2 aria-hidden="true" /> Really delete?
    </button>
  ) : (
    <button type="button" className="icon-btn icon-btn--danger" onClick={() => setArmed(true)} aria-label={label} title={label}>
      <FiTrash2 />
    </button>
  );
}
