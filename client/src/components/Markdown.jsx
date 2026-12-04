// =====================================================================
// Markdown.jsx  --  SHOWS MARKDOWN TEXT AS REAL HEADINGS, LISTS AND BOXES
// =====================================================================
// MAIN IDEA: miniMarkdown.js turns text into "blocks". This file turns
// each block into a React element. It never uses dangerouslySetInnerHTML,
// so the text can never run as code. (That keeps it SAFE.)

import { parseInline, parseMarkdown } from '../lib/miniMarkdown.js';

// Draw one line of text, with **bold** and `code` pieces.
function Inline({ text }) {
  return parseInline(text).map((piece, i) => {
    if (piece.kind === 'bold') return <strong key={i}>{piece.text}</strong>;
    if (piece.kind === 'code') return <code key={i}>{piece.text}</code>;
    return piece.text;
  });
}

// Draw a list of blocks (this calls itself for boxes inside boxes).
function Blocks({ blocks }) {
  return blocks.map((b, i) => {
    switch (b.type) {
      case 'h': {
        const Tag = `h${Math.min(b.level + 1, 6)}`; // "#" becomes <h2> because the dialog title is <h1>-level
        return <Tag key={i}><Inline text={b.text} /></Tag>;
      }
      case 'p':
        return <p key={i}><Inline text={b.text} /></p>;
      case 'ul':
        return <ul key={i}>{b.items.map((it, j) => <li key={j} className={it.depth ? 'doc__sub' : undefined}><Inline text={it.text} /></li>)}</ul>;
      case 'ol':
        return <ol key={i}>{b.items.map((it, j) => <li key={j} className={it.depth ? 'doc__sub' : undefined}><Inline text={it.text} /></li>)}</ol>;
      case 'code':
        return <pre key={i}><code>{b.text}</code></pre>;
      case 'hr':
        return <hr key={i} />;
      case 'quote':
        // A highlighted box. This is how "MUST KNOW" parts stand out.
        return <aside key={i} className="doc__box"><Blocks blocks={b.children} /></aside>;
      default:
        return null;
    }
  });
}

export default function Markdown({ source }) {
  return (
    <div className="doc">
      <Blocks blocks={parseMarkdown(source)} />
    </div>
  );
}
