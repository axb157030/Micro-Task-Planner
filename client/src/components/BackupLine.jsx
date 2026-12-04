// =====================================================================
// BackupLine.jsx  --  THE "PLAN B" LINE
// =====================================================================
// MAIN IDEA: a task or micro-step can have a backup. It stays quiet until the
// main item is overdue and not done, then shows a "use this" flag.

import { FiRotateCcw } from 'react-icons/fi';
import { CheckBox } from './Bits.jsx';

/**
 * The "Plan B" line. It quietly sits under an item, and lights up
 * when the main item is overdue and still not done.
 */
export default function BackupLine({ backup, needed, onToggle, disabled }) {
  if (!backup) return null;
  return (
    <div className={`backup${needed ? ' is-needed' : ''}${backup.completed ? ' is-done' : ''}`}>
      <CheckBox checked={backup.completed} onChange={onToggle} disabled={disabled} label={`Mark backup “${backup.title}” as ${backup.completed ? 'not done' : 'done'}`} />
      <FiRotateCcw className="backup__icon" aria-hidden="true" />
      <span className="backup__text">
        <b>Plan B:</b> {backup.title}
        {backup.notes && <em> · {backup.notes}</em>}
      </span>
      {needed && !backup.completed && <span className="backup__flag">use this</span>}
    </div>
  );
}
