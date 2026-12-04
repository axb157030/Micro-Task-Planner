// =====================================================================
// TaskCard.jsx  --  ONE TASK, DRAWN AS A CARD
// =====================================================================
// MAIN IDEA: this component only DRAWS. It owns no data. Every button calls a
// function from `handlers` (given by App.jsx). That is why the same card works
// in the Week, Deck and Board views, and in either storage mode.

import { FiEdit2, FiPlus, FiStar } from 'react-icons/fi';
import { isOverdue, progressOf } from '../lib/derive.js';
import { formatPriority } from '../lib/format.js';
import BackupLine from './BackupLine.jsx';
import { CheckBox, DeleteButton, PriorityFlag, WindowChip } from './Bits.jsx';
import ProgressRing from './ProgressRing.jsx';

// One micro-step row inside a card.
function MicroStep({ sub, handlers, canWrite }) {
  const overdue = isOverdue(sub, sub.completed);
  return (
    <li className={`micro${sub.completed ? ' is-done' : ''}${overdue ? ' is-overdue' : ''}`}>
      <div className="micro__row">
        <CheckBox checked={sub.completed} disabled={!canWrite} onChange={() => handlers.toggleSubtask(sub)} label={`Mark “${sub.title}” as ${sub.completed ? 'not done' : 'done'}`} />
        <div className="micro__main">
          <span className="micro__title">{sub.title}</span>
          <span className="micro__meta">
            <WindowChip item={sub} overdue={overdue} />
            {sub.priority && formatPriority(sub.priority) !== 'Medium' && <PriorityFlag priority={sub.priority} />}
          </span>
          {sub.description && <span className="micro__desc">{sub.description}</span>}
          {sub.notes && <span className="micro__notes">📝 {sub.notes}</span>}
        </div>
        <span className="micro__actions">
          <button type="button" className="icon-btn" disabled={!canWrite} onClick={() => handlers.editSubtask(sub)} aria-label={`Edit “${sub.title}”`} title="Edit">
            <FiEdit2 />
          </button>
          <DeleteButton label={`Delete “${sub.title}”`} onConfirm={() => handlers.removeSubtask(sub.id)} />
        </span>
      </div>
      <BackupLine backup={sub.backup} needed={overdue} disabled={!canWrite} onToggle={() => handlers.toggleBackupOfSubtask(sub)} />
    </li>
  );
}

/**
 * A task card. `variant` only changes how much is shown:
 *   deck / board: everything; week: description hidden to stay slim.
 */
export default function TaskCard({ task, handlers, canWrite, variant = 'deck', index = 0 }) {
  const progress = progressOf(task);
  const done = progress.percent === 100;
  const overdue = isOverdue(task, done);
  const subs = task.subtasks || [];

  return (
    <article
      className={`card card--${variant}${done ? ' is-done' : ''}${overdue ? ' is-overdue' : ''}`}
      style={{ '--i': index }}
    >
      <span className="card__tape" aria-hidden="true" />

      <header className="card__head">
        {progress.hasSubs ? (
          <ProgressRing percent={progress.percent} caption={`${progress.done} of ${progress.total} micro-steps done`} />
        ) : (
          <CheckBox checked={task.completed} disabled={!canWrite} onChange={() => handlers.toggleTask(task)} label={`Mark “${task.title}” as ${task.completed ? 'not done' : 'done'}`} />
        )}
        <div className="card__titles">
          <h3 className="card__title">{task.title}</h3>
          <div className="card__chips">
            <WindowChip item={task} overdue={overdue} />
            <PriorityFlag priority={task.priority} />
            {progress.hasSubs && (
              <span className="chip">
                <FiStar aria-hidden="true" /> {progress.done}/{progress.total} steps
              </span>
            )}
          </div>
        </div>
      </header>

      {variant !== 'week' && task.description && <p className="card__desc">{task.description}</p>}
      {task.notes && variant !== 'week' && <p className="card__notes">📝 {task.notes}</p>}

      {subs.length > 0 && (
        <ul className="micro-list">
          {subs.map((s) => (
            <MicroStep key={s.id} sub={s} handlers={handlers} canWrite={canWrite} />
          ))}
        </ul>
      )}

      <BackupLine backup={task.backup} needed={overdue} disabled={!canWrite} onToggle={() => handlers.toggleBackupOfTask(task)} />

      <footer className="card__foot">
        <button type="button" className="btn btn--tiny" disabled={!canWrite} onClick={() => handlers.addSubtask(task)}>
          <FiPlus aria-hidden="true" /> Micro-step
        </button>
        <span className="card__spacer" />
        <span className="card__added" title="Creation date">
          Added {new Date(task.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
        </span>
        <button type="button" className="icon-btn" disabled={!canWrite} onClick={() => handlers.editTask(task)} aria-label={`Edit “${task.title}”`} title="Edit">
          <FiEdit2 />
        </button>
        <DeleteButton label={`Delete “${task.title}”`} onConfirm={() => handlers.removeTask(task.id)} />
      </footer>
    </article>
  );
}
