// =====================================================================
// client/src/App.jsx  --  THE MAIN SCREEN
// =====================================================================
//
// MAIN IDEA: App.jsx is the "boss" component. It:
//   1. asks useTasks() for the tasks and the actions (add, edit, delete...)
//   2. remembers small screen choices (which view, which order, which dialog)
//   3. draws the page and hands data down to smaller components
//
// REACT IN ONE MINUTE:
//   - A component is a function that returns what the screen should look like.
//   - `useState` gives a component a memory. Changing it redraws the screen.
//   - Data flows DOWN (parent -> child as "props"). Events flow UP
//     (a child calls a function its parent gave it).

import { useMemo, useState } from 'react';
import { FiBookOpen, FiColumns, FiDownload, FiGrid, FiHelpCircle, FiLayers, FiPlus } from 'react-icons/fi';
import ExportDialog from './components/ExportDialog.jsx';
import HelpDialog from './components/HelpDialog.jsx';
import ItemModal from './components/ItemModal.jsx';
import StatusBanner from './components/StatusBanner.jsx';
import StorageBar from './components/StorageBar.jsx';
import StorageDialog from './components/StorageDialog.jsx';
import { BoardView, DeckView, EmptyState, WeekView } from './components/Views.jsx';
import { sortTasks } from './lib/derive.js';
import { useTasks } from './lib/useTasks.js';

// The three ways to look at tasks: [key, label, icon].
const VIEWS = [
  ['week', 'Week', FiGrid],
  ['deck', 'Deck', FiLayers],
  ['board', 'Board', FiColumns],
];

export default function App() {
  // ALL task data and actions come from this one hook (see lib/useTasks.js).
  const store = useTasks();

  // ---- small screen-only choices (these are NOT saved anywhere) ----
  const [view, setView] = useState('week'); // 'week' | 'deck' | 'board'
  const [order, setOrder] = useState('due'); // 'insertion' | 'due' | 'priority'
  const [preventOverlap, setPreventOverlap] = useState(false);
  // Which dialog is open? null = none. Otherwise { type: 'task' | 'subtask' | 'export' | 'settings' | 'help', ... }
  const [modal, setModal] = useState(null);

  // Sort tasks only when the tasks or the order change (not on every redraw).
  const sorted = useMemo(() => sortTasks(store.tasks, order), [store.tasks, order]);
  const close = () => setModal(null);

  const onDatabase = store.mode === 'database';
  // In database mode with a broken database there is nothing to show.
  const dbBroken = onDatabase && !store.dbReady && !store.loading;

  // Everything a task card can ask us to do. Cards call these; we do the work.
  const handlers = {
    toggleTask: store.toggleTask,
    toggleSubtask: store.toggleSubtask,
    toggleBackupOfTask: store.toggleBackupOfTask,
    toggleBackupOfSubtask: store.toggleBackupOfSubtask,
    removeTask: store.removeTask,
    removeSubtask: store.removeSubtask,
    // Editing opens a dialog instead of changing data right away.
    editTask: (task) => setModal({ type: 'task', task }),
    addSubtask: (task) => setModal({ type: 'subtask', parent: task }),
    editSubtask: (sub) => setModal({ type: 'subtask', sub, parent: store.tasks.find((t) => t.id === sub.taskId) }),
  };

  const viewProps = { tasks: sorted, handlers, canWrite: store.canWrite };
  const View = { week: WeekView, deck: DeckView, board: BoardView }[view];

  // Decide which dialog (if any) to draw.
  const renderModal = () => {
    if (!modal) return null;
    if (modal.type === 'help') return <HelpDialog onClose={close} />;
    if (modal.type === 'export') {
      return <ExportDialog tasks={sorted} canWrite={store.canWrite} handlers={handlers} source={store.mode === 'database' ? 'database' : 'session'} onClose={close} />;
    }
    if (modal.type === 'settings') return <StorageDialog store={store} onClose={close} />;

    if (modal.type === 'task') {
      const editing = modal.task; // undefined when making a NEW task
      return (
        <ItemModal
          kind="task"
          initial={editing}
          siblings={store.tasks}
          preventOverlap={preventOverlap}
          onClose={close}
          // Save button: edit the old task, or add a new one (with its draft micro-steps).
          onSubmit={(value, drafts) =>
            editing ? store.editTask(editing.id, value) : store.addTask({ ...value, subtasks: drafts })
          }
        />
      );
    }

    // Otherwise it's a micro-step: either a new one (only `parent`) or an edit (`sub` + `parent`).
    const { parent, sub } = modal;
    if (!parent) return null;
    return (
      <ItemModal
        kind="subtask"
        parent={parent}
        initial={sub}
        siblings={parent.subtasks || []}
        preventOverlap={preventOverlap}
        onClose={close}
        onSubmit={(value) => (sub ? store.editSubtask(sub.id, value) : store.addSubtask(parent.id, value))}
      />
    );
  };

  // What to show in the main area.
  const renderStage = () => {
    if (store.loading) return <p className="loading">Reading your tasks from the database…</p>;
    if (dbBroken) return <p className="loading">The database isn’t ready, so there are no tasks to show. Fix it with the message above, or switch to “Session only”.</p>;
    if (sorted.length === 0) return <EmptyState canWrite={store.canWrite} onAdd={() => setModal({ type: 'task' })} />;
    return <View {...viewProps} />;
  };

  return (
    <div className="notebook">
      <div className="notebook__page">
        <header className="topbar">
          <h1 className="brand">
            <FiBookOpen aria-hidden="true" /> Micro-task Planner
            <small>big days, tiny steps</small>
          </h1>

          <div className="topbar__actions">
            <button type="button" className="btn btn--primary" disabled={!store.canWrite} onClick={() => setModal({ type: 'task' })}>
              <FiPlus aria-hidden="true" /> New task
            </button>
            <button type="button" className="btn" onClick={() => setModal({ type: 'export' })}>
              <FiDownload aria-hidden="true" /> Download
            </button>
            <button type="button" className="btn" onClick={() => setModal({ type: 'help' })} title="How this app works">
              <FiHelpCircle aria-hidden="true" /> How it works
            </button>
          </div>
        </header>

        {/* THE SWITCH: "Use database" or "Session only" */}
        <StorageBar store={store} onOpenSettings={() => setModal({ type: 'settings' })} />

        <nav className="toolbar" aria-label="View options">
          <div className="segmented" role="tablist" aria-label="View">
            {VIEWS.map(([key, label, Icon]) => (
              <button key={key} type="button" role="tab" aria-selected={view === key} className={view === key ? 'is-on' : ''} onClick={() => setView(key)}>
                <Icon aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          <label className="toolbar__item">
            <span>Order</span>
            <select value={order} onChange={(e) => setOrder(e.target.value)}>
              <option value="due">By due date</option>
              <option value="insertion">As I added them</option>
              <option value="priority">By priority</option>
            </select>
          </label>

          <label className="check toolbar__item">
            <input type="checkbox" checked={preventOverlap} onChange={(e) => setPreventOverlap(e.target.checked)} />
            <span>Avoid overlaps</span>
          </label>
        </nav>

        <StatusBanner store={store} onOpenSettings={() => setModal({ type: 'settings' })} />

        <main className="stage">{renderStage()}</main>
      </div>

      {renderModal()}
    </div>
  );
}
