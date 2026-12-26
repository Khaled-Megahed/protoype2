import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

describe('Custom Branded Scrollbar Design', () => {
  const tokensCss = fs.readFileSync('src/styles/tokens.css', 'utf8');
  const layoutsCss = fs.readFileSync('src/styles/layouts.css', 'utf8');
  const refCss = fs.readFileSync('src/styles/reference-layout.css', 'utf8');
  const landingCss = fs.readFileSync('src/styles/landing-navbar.css', 'utf8');
  const codeEditorSrc = fs.readFileSync('src/components/CodeEditor.jsx', 'utf8');

  it('defines light and dark semantic scrollbar tokens in tokens.css', () => {
    const darkIdx = tokensCss.indexOf("[data-theme='dark']");
    assert.ok(darkIdx > 0, 'dark theme section missing');
    const lightSection = tokensCss.slice(0, darkIdx);
    const darkSection = tokensCss.slice(darkIdx);

    for (const token of [
      '--scrollbar-track:',
      '--scrollbar-thumb:',
      '--scrollbar-thumb-hover:',
      '--scrollbar-thumb-active:',
      '--scrollbar-corner:',
    ]) {
      assert.equal(lightSection.includes(token), true, `light theme missing ${token}`);
      assert.equal(darkSection.includes(token), true, `dark theme missing ${token}`);
    }
  });

  it('uses dual-engine WebKit padding-box rules and guarded Firefox @supports fallback', () => {
    assert.match(tokensCss, /\*::-webkit-scrollbar/);
    assert.match(tokensCss, /:root::-webkit-scrollbar,\s*html::-webkit-scrollbar/);
    assert.match(tokensCss, /background-clip:\s*padding-box/);
    assert.match(tokensCss, /::-webkit-scrollbar-thumb:hover/);
    assert.match(tokensCss, /::-webkit-scrollbar-thumb:active/);
    assert.match(tokensCss, /@supports not selector\(::-webkit-scrollbar\)/);
    assert.match(tokensCss, /scrollbar-color:\s*var\(--scrollbar-thumb\)\s+var\(--scrollbar-track\)/);
  });

  it('removes conflicting unguarded scrollbar-color overrides while keeping compact strip rules', () => {
    assert.equal(layoutsCss.includes('scrollbar-color: var(--border-strong)'), false);
    assert.equal(refCss.includes('scrollbar-color: var(--border-strong)'), false);
    assert.equal(layoutsCss.includes('scrollbar-gutter: stable;'), true);
    assert.match(layoutsCss, /\.lesson-journey-strip[\s\S]*?scrollbar-width:\s*none;/);
    assert.match(landingCss, /\.lp-code-body[\s\S]*?--scrollbar-thumb:/);
  });

  it('themes Monaco scrollbar sliders in both simular-light and simular-dark without touching range sliders', () => {
    const lightStart = codeEditorSrc.indexOf("defineTheme('simular-light'");
    const darkStart = codeEditorSrc.indexOf("defineTheme('simular-dark'");
    assert.ok(lightStart > 0 && darkStart > lightStart);

    const lightTheme = codeEditorSrc.slice(lightStart, darkStart);
    const darkTheme = codeEditorSrc.slice(darkStart, darkStart + 900);

    for (const key of [
      'scrollbar.shadow',
      'scrollbarSlider.background',
      'scrollbarSlider.hoverBackground',
      'scrollbarSlider.activeBackground',
    ]) {
      assert.equal(lightTheme.includes(key), true, `simular-light missing ${key}`);
      assert.equal(darkTheme.includes(key), true, `simular-dark missing ${key}`);
    }

    assert.equal(tokensCss.includes('::-webkit-slider-thumb'), false);
    assert.equal(tokensCss.includes('::-moz-range-thumb'), false);
  });
});
