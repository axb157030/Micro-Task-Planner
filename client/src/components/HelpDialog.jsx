// =====================================================================
// HelpDialog.jsx  --  THE "HOW IT WORKS" WINDOW
// =====================================================================
// MAIN IDEA: shows the guide written in docs/HOW_IT_WORKS.md.
// The `?raw` at the end of the import is a Vite trick: it loads the file's
// text as a plain string, ready to show. Edit the .md file to change this
// window; no other code needs to change.

import { useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import guide from '../docs/HOW_IT_WORKS.md?raw';
import Markdown from './Markdown.jsx';

export default function HelpDialog({ onClose }) {
  // Escape closes the window.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal__sheet modal__sheet--wide" role="dialog" aria-modal="true" aria-label="How this app works">
        <header className="modal__head">
          <h2>How it works</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <FiX />
          </button>
        </header>
        <div className="modal__body">
          <Markdown source={guide} />
        </div>
      </div>
    </div>
  );
}
