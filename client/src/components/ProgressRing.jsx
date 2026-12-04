// =====================================================================
// ProgressRing.jsx  --  THE ROUND PROGRESS METER
// =====================================================================
// MAIN IDEA: a circle drawn with SVG. A circle's outline length is
// 2 x pi x radius ("circumference"). We draw the outline as a dash that is
// that long, then slide it back (the "offset") so only the done part shows.

import { useId } from 'react';
import { FiCheck } from 'react-icons/fi';

/** Animated completion ring. The arc grows smoothly; at 100% it pops a check and sparkles. */
export default function ProgressRing({ percent, size = 56, caption }) {
  const gradId = `ring-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // The math: offset = whole outline x (1 - fraction done).
  // 0% done -> offset = whole outline (nothing shows). 100% -> offset 0 (full circle).
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);
  const done = percent >= 100;

  return (
    <div
      className={`ring${done ? ' is-done' : ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={caption || `${percent}% complete`}
      title={caption || `${percent}% complete`}
    >
      <svg viewBox="0 0 56 56" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f0a35e" />
            <stop offset="100%" stopColor="#3f9d74" />
          </linearGradient>
        </defs>
        <circle className="ring__track" cx="28" cy="28" r={radius} />
        <circle
          className="ring__arc"
          cx="28"
          cy="28"
          r={radius}
          stroke={`url(#${gradId})`}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 28 28)"
        />
      </svg>
      <span className="ring__center">{done ? <FiCheck className="ring__check" /> : <span className="ring__pct">{percent}%</span>}</span>
      {done && (
        <span className="ring__sparkles" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <i key={i} style={{ '--i': i }} />
          ))}
        </span>
      )}
    </div>
  );
}
