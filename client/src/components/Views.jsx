// =====================================================================
// Views.jsx  --  WEEK, DECK AND BOARD
// =====================================================================
// MAIN IDEA: three ways to arrange the SAME tasks.
//   WeekView  -> a 7-column calendar (CSS grid). Each task sits on its start day.
//   DeckView  -> cards fanned out like a hand of cards.
//   BoardView -> Kanban columns: To do / In progress / Done.
// Same data, different layout. The data is never copied or changed here.

import { useMemo, useState } from 'react';
import { FiChevronLeft, FiChevronRight, FiInbox } from 'react-icons/fi';
import { fromWall, toWall } from '@shared/rules.js';
import { statusOf } from '../lib/derive.js';
import { MONTH_NAMES, WEEKDAYS, pad } from '../lib/format.js';
import TaskCard from './TaskCard.jsx';

// Shown when there are no tasks yet.
export function EmptyState({ canWrite, onAdd }) {
  return (
    <div className="empty">
      <FiInbox aria-hidden="true" />
      <h2>A blank page</h2>
      <p>Add a task, then break it into tiny micro-steps. Only the title is required.</p>
      <button type="button" className="btn btn--primary" disabled={!canWrite} onClick={onAdd}>
        Write the first task
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ deck */

/** A fanned deck: every card is fully visible, just tilted a little like cards on a desk. */
export function DeckView({ tasks, ...card }) {
  return (
    <div className="deck">
      {tasks.map((t, i) => (
        <TaskCard key={t.id} task={t} index={i} variant="deck" {...card} />
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- board */

const COLUMNS = [
  ['todo', 'To do'],
  ['doing', 'In progress'],
  ['done', 'Done'],
];

export function BoardView({ tasks, ...card }) {
  return (
    <div className="board">
      {COLUMNS.map(([key, title]) => {
        const items = tasks.filter((t) => statusOf(t) === key);
        return (
          <section key={key} className={`board__col board__col--${key}`} aria-label={title}>
            <h2 className="board__title">
              {title} <span className="board__count">{items.length}</span>
            </h2>
            <div className="board__cards">
              {items.map((t, i) => (
                <TaskCard key={t.id} task={t} index={i} variant="board" {...card} />
              ))}
              {items.length === 0 && <p className="board__empty">Nothing here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ week */

// One day in milliseconds. Calendar math = adding/subtracting multiples of this.
const DAY = 24 * 60 * 60 * 1000;

// The Sunday that begins the current week (as a no-time-zone timestamp).
function startOfWeekWall(now = new Date()) {
  const dayMs = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return dayMs - new Date(dayMs).getUTCDay() * DAY; // Sunday
}

/** Where a task sits on the calendar: its start day, or its due day if it has no start. */
const anchorOf = (task) => toWall(task.start) ?? toWall(task.due);

// THE CALENDAR.
// 1. Make 7 day-slots for the visible week.
// 2. Drop each task into the slot of its start day (or due day).
// 3. No dates at all -> the "Anytime" tray under the calendar.
// 4. Tasks in other weeks are only counted ("N more in other weeks").
export function WeekView({ tasks, ...card }) {
  const [weekStart, setWeekStart] = useState(() => startOfWeekWall());

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => weekStart + i * DAY), [weekStart]);
  const today = Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

  // useMemo = "only redo this work when `tasks` or `days` change".
  const { byDay, unscheduled, elsewhere } = useMemo(() => {
    const map = new Map(days.map((d) => [d, []]));
    const loose = [];
    let outside = 0;
    for (const t of tasks) {
      const a = anchorOf(t);
      if (a == null) {
        loose.push(t);
        continue;
      }
      const dayMs = a - (((a % DAY) + DAY) % DAY);
      if (map.has(dayMs)) map.get(dayMs).push(t);
      else outside += 1;
    }
    for (const list of map.values()) list.sort((x, y) => anchorOf(x) - anchorOf(y));
    return { byDay: map, unscheduled: loose, elsewhere: outside };
  }, [tasks, days]);

  const first = fromWall(days[0]);
  const last = fromWall(days[6]);
  const label =
    first.month === last.month
      ? `${MONTH_NAMES[first.month - 1]} ${first.day}–${last.day}, ${last.year}`
      : `${MONTH_NAMES[first.month - 1]} ${first.day} – ${MONTH_NAMES[last.month - 1]} ${last.day}, ${last.year}`;

  return (
    <div className="week">
      <div className="week__nav">
        <button type="button" className="icon-btn" onClick={() => setWeekStart((w) => w - 7 * DAY)} aria-label="Previous week">
          <FiChevronLeft />
        </button>
        <h2 className="week__label">{label}</h2>
        <button type="button" className="icon-btn" onClick={() => setWeekStart((w) => w + 7 * DAY)} aria-label="Next week">
          <FiChevronRight />
        </button>
        <button type="button" className="btn btn--tiny" onClick={() => setWeekStart(startOfWeekWall())}>
          This week
        </button>
        {elsewhere > 0 && <span className="week__hint">{elsewhere} more scheduled in other weeks</span>}
      </div>

      <div className="week__grid">
        {days.map((d) => {
          const list = byDay.get(d);
          const date = fromWall(d);
          return (
            <section key={d} className={`day${d === today ? ' is-today' : ''}`} aria-label={`${WEEKDAYS[new Date(d).getUTCDay()]} ${date.month}/${date.day}`}>
              <h3 className="day__head">
                <span className="day__wd">{WEEKDAYS[new Date(d).getUTCDay()]}</span>
                <span className="day__num">{pad(date.day)}</span>
              </h3>
              <div className="day__cards">
                {list.map((t, i) => (
                  <TaskCard key={t.id} task={t} index={i} variant="week" {...card} />
                ))}
                {list.length === 0 && <p className="day__empty">·</p>}
              </div>
            </section>
          );
        })}
      </div>

      {unscheduled.length > 0 && (
        <section className="tray" aria-label="Tasks without dates">
          <h2 className="tray__title">Anytime <small>(no dates)</small></h2>
          <div className="tray__cards">
            {unscheduled.map((t, i) => (
              <TaskCard key={t.id} task={t} index={i} variant="week" {...card} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
