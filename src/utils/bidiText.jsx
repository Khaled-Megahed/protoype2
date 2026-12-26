import { splitBidiSegments } from './bidiTokens';

/**
 * Renders Arabic/English mixed text with `<bdi dir="ltr">` isolation around
 * code tokens, Big-O expressions, function calls, and Latin parentheticals.
 */
export function renderBidiText(text, { mono = false } = {}) {
  const segments = splitBidiSegments(text);
  if (segments.length === 0) return '';

  return segments.map((seg, idx) =>
    seg.ltr ? (
      <bdi
        key={idx}
        dir="ltr"
        className={mono ? 'bidi-ltr font-mono' : 'bidi-ltr'}
      >
        {seg.text}
      </bdi>
    ) : (
      <span key={idx}>{seg.text}</span>
    )
  );
}
