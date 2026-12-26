/**
 * Live Page Context Reader
 * Captures the currently visible page headings, inputs, tables, explanations,
 * and alerts from <main> while excluding Simo's own drawer and Monaco DOM fragments.
 */

const SKIP_SELECTOR =
  '.drawer-backdrop, .simo-chat-window, .simo-chat-fab, .simo-coach-float, .simo-dock-pill, [role="dialog"], .monaco-editor, svg, script, style, noscript, [aria-hidden="true"]';

function isNodeHidden(el) {
  if (!el || el.nodeType !== 1) return false;
  if (el.hasAttribute('hidden')) return true;
  if (el.style && el.style.display === 'none') return true;
  if (el.matches && el.matches(SKIP_SELECTOR)) return true;
  return false;
}

export function extractVisiblePageSnapshot() {
  if (typeof document === 'undefined') return null;

  const root =
    document.querySelector('main.page-container') ||
    document.querySelector('main') ||
    document.body;

  if (!root) return null;

  // 1. Collect visible headings (h1..h3) outside drawer/editor
  const headings = [];
  const seenHeadings = new Set();
  for (const h of root.querySelectorAll('h1, h2, h3')) {
    if (h.closest(SKIP_SELECTOR) || isNodeHidden(h)) continue;
    const text = (h.innerText || h.textContent || '').replace(/\s+/g, ' ').trim();
    if (text && !seenHeadings.has(text)) {
      seenHeadings.add(text);
      headings.push(text);
      if (headings.length >= 8) break;
    }
  }

  // 2. Collect visible non-password form inputs outside drawer/editor
  const activeInputs = [];
  for (const field of root.querySelectorAll('input, select, textarea')) {
    if (field.closest(SKIP_SELECTOR) || isNodeHidden(field)) continue;
    const type = (field.getAttribute('type') || '').toLowerCase();
    if (type === 'password' || type === 'hidden') continue;
    const val = String(field.value ?? '').trim();
    if (!val) continue;

    let label = field.getAttribute('aria-label') || field.getAttribute('placeholder') || '';
    if (!label) {
      const parentLabel = field.closest('label');
      if (parentLabel) {
        label = (parentLabel.innerText || '').replace(/\s+/g, ' ').trim();
      }
    }
    activeInputs.push({
      label: label ? label.slice(0, 60) : field.tagName.toLowerCase(),
      value: val.slice(0, 120),
    });
    if (activeInputs.length >= 10) break;
  }

  // 3. Collect visible mission bars & alert summaries outside drawer/editor
  const activeAlerts = [];
  const seenAlerts = new Set();
  for (const box of root.querySelectorAll('.lesson-mission-bar, .alert-box')) {
    if (box.closest(SKIP_SELECTOR) || isNodeHidden(box)) continue;
    const text = (box.innerText || box.textContent || '').replace(/\s+/g, ' ').trim();
    if (text && !seenAlerts.has(text)) {
      seenAlerts.add(text);
      activeAlerts.push(text.slice(0, 220));
      if (activeAlerts.length >= 4) break;
    }
  }

  // 4. Clone root to strip drawer, Monaco DOM, and hidden/SVG elements cleanly
  const clone = root.cloneNode(true);
  for (const node of clone.querySelectorAll(SKIP_SELECTOR)) {
    node.remove();
  }
  for (const hiddenEl of clone.querySelectorAll('[hidden]')) {
    hiddenEl.remove();
  }

  // Format tables cleanly as readable pipe rows before extracting text
  for (const row of clone.querySelectorAll('tr')) {
    const cells = [...row.querySelectorAll('th, td')].map((c) =>
      (c.textContent || '').replace(/\s+/g, ' ').trim()
    );
    if (cells.length > 0) {
      row.textContent = `\n[Row] ${cells.join(' | ')}\n`;
    }
  }

  const rawText = clone.textContent || '';
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Deduplicate immediate repetitions & cap length
  const deduped = [];
  for (const line of lines) {
    if (deduped[deduped.length - 1] !== line) {
      deduped.push(line);
    }
  }

  let visibleText = deduped.join('\n');
  if (visibleText.length > 2400) {
    visibleText = `${visibleText.slice(0, 2400)}\n... [truncated]`;
  }

  return {
    pageLabel: headings[0] || null,
    headings,
    activeInputs,
    activeAlerts,
    visibleText,
  };
}
