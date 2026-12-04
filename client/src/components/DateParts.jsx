// =====================================================================
// DateParts.jsx  --  THE FIVE LINKED DATE DROPDOWNS
// =====================================================================
// MAIN IDEA: year -> month -> day -> hour -> minute. Each box stays locked
// until the one before it has a value (the "chain rule" from shared/rules.js).
// Blank parts get today's date at 6:00 AM when the task is saved.

import { FiCalendar, FiSun, FiX } from 'react-icons/fi';
import { PARTS, daysInMonth, isEmptyDate } from '@shared/rules.js';
import { MONTH_NAMES, pad } from '../lib/format.js';
import { isPartEnabled, previewDate, setPart, todayAtSix } from '../lib/dateParts.js';

// range(1, 3) -> [1, 2, 3]. Used to build the dropdown choices.
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

const LABELS = { year: 'Year', month: 'Month', day: 'Day', hour: 'Hour', minute: 'Min' };

/**
 * Five linked selects. Each one unlocks only after the one before it has a value
 * (year → month → day → hour → minute). Anything left blank gets today / 6:00 AM.
 */
export default function DateParts({ legend, value, onChange }) {
  const now = new Date();
  const thisYear = now.getFullYear();
  const years = range(Math.min(thisYear - 1, value.year ?? thisYear), Math.max(thisYear + 8, value.year ?? thisYear));
  // How many days the chosen month has (so you can't pick Feb 30).
  const dim = daysInMonth(value.year ?? thisYear, value.month ?? now.getMonth() + 1);

  const options = {
    year: years.map((y) => [y, String(y)]),
    month: range(1, 12).map((m) => [m, MONTH_NAMES[m - 1]]),
    day: range(1, dim).map((d) => [d, String(d)]),
    hour: range(0, 23).map((h) => [h, pad(h)]),
    minute: range(0, 59).map((m) => [m, pad(m)]),
  };

  // A dropdown changed: "" means cleared (null), otherwise a number.
    // setPart() also clears later parts when an earlier one is cleared.
  const change = (key, raw) => onChange(setPart(value, key, raw === '' ? null : Number(raw)));

  return (
    <fieldset className="dateparts">
      <legend>
        <FiCalendar aria-hidden="true" /> {legend}
      </legend>

      <div className="dateparts__row">
        {PARTS.map((key) => (
          <label key={key} className={`dateparts__part dateparts__part--${key}`}>
            <span>{LABELS[key]}</span>
            <select
              value={value[key] ?? ''}
              disabled={!isPartEnabled(value, key)}
              onChange={(e) => change(key, e.target.value)}
              aria-label={`${legend} ${LABELS[key].toLowerCase()}`}
            >
              <option value="">—</option>
              {options[key].map(([v, text]) => (
                <option key={v} value={v}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="dateparts__foot">
        <span className={`dateparts__preview${isEmptyDate(value) ? ' is-empty' : ''}`}>{previewDate(value, now)}</span>
        <span className="dateparts__buttons">
          <button type="button" className="btn btn--tiny" onClick={() => onChange(todayAtSix(now))}>
            <FiSun aria-hidden="true" /> Today 6:00
          </button>
          <button type="button" className="btn btn--tiny" onClick={() => onChange(setPart(value, 'year', null))} disabled={isEmptyDate(value)}>
            <FiX aria-hidden="true" /> Clear
          </button>
        </span>
      </div>
    </fieldset>
  );
}
