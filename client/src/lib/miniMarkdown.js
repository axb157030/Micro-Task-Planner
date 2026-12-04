// =====================================================================
// client/src/lib/miniMarkdown.js  --  A TINY MARKDOWN READER
// =====================================================================
//
// WHY THIS EXISTS: the "How it works" guide is a normal Markdown file
// (HOW_IT_WORKS.md) so you can read it anywhere. To show it INSIDE the app
// without adding a big library, this file understands just the few marks
// that guide uses:
//
//     # Heading            (also ## and ###)
//     plain paragraphs
//     - bullet lists       1. numbered lists   (indent 2 spaces for a sub-item)
//     > a box              (lines starting with ">" become a highlighted box)
//     ``` code blocks ```
//     ---                  (a divider line)
//     **bold** and `code`  (inside any text)
//
// HOW IT WORKS: it reads the text line by line and builds a list of "blocks"
// (like { type: 'h', level: 2, text: 'Hello' }). Another file (Markdown.jsx)
// turns those blocks into React elements. Keeping the two jobs apart makes
// each easy to understand and easy to test.

// A line that begins a NEW block (so a paragraph must stop before it).
const BULLET = /^\s*[-*]\s+/;
const NUMBER = /^\s*\d+\.\s+/;
const HEADING = /^(#{1,4})\s+(.*)$/;
const isBlockStart = (line) =>
  HEADING.test(line) || line.startsWith('>') || line.startsWith('```') || BULLET.test(line) || NUMBER.test(line) || /^---+\s*$/.test(line);

/** Turn Markdown text into a list of blocks. */
export function parseMarkdown(source) {
  return parseLines(String(source).replace(/\r\n/g, '\n').split('\n'));
}

function parseLines(lines) {
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 1) blank line: skip
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 2) code block: everything between two ``` lines, kept exactly as written
    if (line.startsWith('```')) {
      const code = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1; // skip the closing ```
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }

    // 3) heading
    const h = HEADING.exec(line);
    if (h) {
      blocks.push({ type: 'h', level: h[1].length, text: h[2].trim() });
      i += 1;
      continue;
    }

    // 4) divider
    if (/^---+\s*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 5) box (blockquote): collect the ">" lines, remove the ">", and read the inside as Markdown too
    if (line.startsWith('>')) {
      const inner = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        inner.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', children: parseLines(inner) });
      continue;
    }

    // 6) bullet list or numbered list
    const listKind = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : null;
    if (listKind) {
      const marker = listKind === 'ul' ? BULLET : NUMBER;
      const items = [];
      while (i < lines.length && marker.test(lines[i])) {
        // An item indented by 2+ spaces is a "sub-item" (depth 1), shown a bit to the right.
        const depth = /^\s{2,}/.test(lines[i]) ? 1 : 0;
        items.push({ text: lines[i].replace(marker, '').trim(), depth });
        i += 1;
      }
      blocks.push({ type: listKind, items });
      continue;
    }

    // 7) otherwise: a paragraph. Keep reading until a blank line or a new block begins.
    const para = [line.trim()];
    i += 1;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) {
      para.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'p', text: para.join(' ') });
  }

  return blocks;
}

/**
 * Split one line of text into pieces: plain text, **bold**, and `code`.
 * Returns a list like [{ kind: 'text', text: 'Hi ' }, { kind: 'bold', text: 'there' }].
 */
export function parseInline(text) {
  return String(text)
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .filter(Boolean)
    .map((part) => {
      if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return { kind: 'bold', text: part.slice(2, -2) };
      if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return { kind: 'code', text: part.slice(1, -1) };
      return { kind: 'text', text: part };
    });
}
