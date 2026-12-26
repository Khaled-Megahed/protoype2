import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { describe, it } from 'node:test';
import { SUBJECT_CATALOG } from '../src/data/catalogData.js';
import { VALID_SUBJECTS } from '../src/utils/urlRouter.js';

function extractPrePaintThemeScript(html) {
  const match = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match, 'Expected blocking inline pre-paint theme script in index.html');
  return match[1];
}

function runPrePaintScript(script, { search = '', stored = undefined, throwOnStorage = false } = {}) {
  const docEl = { dataset: {}, style: {} };
  const context = {
    URLSearchParams,
    window: {
      location: { search },
      localStorage: {
        getItem: () => {
          if (throwOnStorage) throw new Error('Storage denied');
          return stored === undefined ? null : stored;
        },
      },
    },
    document: { documentElement: docEl },
  };
  vm.runInNewContext(script, context);
  return docEl;
}

describe('Phase A UI/UX regressions', () => {
  it('defines global .panel surface styling matching .card tokens without layout overrides (UX-01)', () => {
    const css = fs.readFileSync('src/styles/components.css', 'utf8');
    const ruleMatch = css.match(/\.card,\s*\.panel\s*\{([^}]*)\}/);
    assert.ok(ruleMatch, 'Expected .card, .panel rule in src/styles/components.css');
    const body = ruleMatch[1];
    assert.match(body, /background:\s*var\(--bg-surface\)/);
    assert.match(body, /border:\s*1px solid var\(--border-subtle\)/);
    assert.match(body, /border-radius:\s*var\(--radius-md\)/);
    assert.match(body, /box-shadow:\s*var\(--shadow-card\)/);
    assert.doesNotMatch(body, /\b(padding|width|height|margin|display)\s*:/);
  });

  it('keeps every catalog subject ID aligned with VALID_SUBJECTS (UX-02)', () => {
    for (const subject of SUBJECT_CATALOG) {
      assert.equal(
        VALID_SUBJECTS.has(subject.id),
        true,
        `Subject "${subject.id}" must exist in VALID_SUBJECTS`
      );
    }
    const arch = SUBJECT_CATALOG.find((s) => s.id === 'computer-architecture');
    assert.ok(arch, 'Expected canonical computer-architecture subject in SUBJECT_CATALOG');
  });

  it('applies saved/URL theme before first paint and handles invalid/blocked storage safely (UX-07)', () => {
    const html = fs.readFileSync('index.html', 'utf8');
    const scriptIdx = html.indexOf('<script>');
    const styleIdx = html.indexOf('rel="stylesheet"');
    const moduleIdx = html.indexOf('type="module"');
    assert.ok(scriptIdx > -1 && scriptIdx < styleIdx && scriptIdx < moduleIdx, 'Pre-paint theme script must run before stylesheets and module scripts');

    const script = extractPrePaintThemeScript(html);

    assert.equal(runPrePaintScript(script, { stored: JSON.stringify({ theme: 'dark', lang: 'ar' }) }).dataset.theme, 'dark');
    assert.equal(runPrePaintScript(script, { stored: JSON.stringify({ theme: 'dark', lang: 'ar' }) }).style.colorScheme, 'dark');
    assert.equal(runPrePaintScript(script, { stored: JSON.stringify({ theme: 'light', lang: 'ar' }) }).dataset.theme, 'light');
    assert.equal(runPrePaintScript(script, { search: '?theme=dark', stored: JSON.stringify({ theme: 'light' }) }).dataset.theme, 'dark');
    assert.equal(runPrePaintScript(script, { search: '?theme=light', stored: JSON.stringify({ theme: 'dark' }) }).dataset.theme, 'light');
    assert.equal(runPrePaintScript(script, { stored: '{not-valid-json' }).dataset.theme, 'light');
    assert.equal(runPrePaintScript(script, { stored: JSON.stringify({ theme: 'neon' }) }).dataset.theme, 'light');
    assert.equal(runPrePaintScript(script, { throwOnStorage: true }).dataset.theme, 'light');
    assert.equal(runPrePaintScript(script, {}).dataset.theme, 'light');

    const tokensCss = fs.readFileSync('src/styles/tokens.css', 'utf8');
    assert.match(tokensCss, /html\.theme-switching/);
  });

  it('uses safe-area aware desktop lane and compact header launcher rules for Simo (UX-12)', () => {
    const componentsCss = fs.readFileSync('src/styles/components.css', 'utf8');
    const layoutsCss = fs.readFileSync('src/styles/layouts.css', 'utf8');
    assert.match(componentsCss, /env\(safe-area-inset-bottom\)/);
    assert.match(componentsCss, /@media \(min-width: 641px\) and \(max-width: 1179px\)/);
    assert.match(layoutsCss, /\.nav-simo-btn/);
    assert.match(layoutsCss, /padding-inline-end:\s*max\(24px, calc\(84px/);
  });
});
