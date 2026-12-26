/**
 * Pure BiDi tokenizer for Arabic + mixed Latin/code/math text.
 * Zero JSX imports so Node unit tests can import directly.
 */

const BIDI_LTR_PATTERN =
  /(\([A-Za-z][^)]*\)|[A-Za-z][A-Za-z0-9_]*\s*\([^)]*\)|return\s+-?\d+|O\([^)]+\)|Big-O|0x[0-9A-Fa-f]+|[A-Za-z_][A-Za-z0-9_]*(?:-[A-Za-z0-9_]+)+|[A-Za-z][A-Za-z0-9_]*(?:\s+[A-Za-z][A-Za-z0-9_]*)*(?:\s*\([^)]*\))?|[≥≤]\s*\d+%?|\b-\d+\b|-\d+)/g;

/**
 * Splits a string into ordered `{ text, ltr }` segments.
 * Only segments containing Latin characters, hex addresses, or negative numbers
 * are marked `ltr: true` so Arabic prose stays naturally RTL.
 */
export function splitBidiSegments(text) {
  const str = String(text ?? '');
  if (!str) return [];

  const segments = [];
  let lastIndex = 0;

  BIDI_LTR_PATTERN.lastIndex = 0;
  let match;
  while ((match = BIDI_LTR_PATTERN.exec(str)) !== null) {
    const start = match.index;
    const token = match[0];
    if (start > lastIndex) {
      segments.push({ text: str.slice(lastIndex, start), ltr: false });
    }
    // Avoid isolating standalone single-letter Arabic punctuation collisions
    const hasLtrContent = /[A-Za-z0-9]/.test(token);
    segments.push({ text: token, ltr: hasLtrContent });
    lastIndex = start + token.length;
  }

  if (lastIndex < str.length) {
    segments.push({ text: str.slice(lastIndex), ltr: false });
  }

  return segments;
}
