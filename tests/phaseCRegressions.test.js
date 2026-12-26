import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { buildExplanation } from '../src/engine/stepExplanation.js';

describe('Phase C Regressions: UX-06, UX-08, UX-10 & Phase B Follow-Ups', () => {
  it('fixes Queue initial narration in AR and EN without leaking Stack terminology, preserving Stack & CPU narration', () => {
    const qAr = buildExplanation(null, true, 'ar', 'queue');
    assert.match(qAr.title, /الطابور|Queue/);
    assert.equal(/المكدس|Stack/i.test(qAr.title + qAr.body), false, 'Queue AR narration must not reference Stack');

    const qEn = buildExplanation(null, true, 'en', 'queue');
    assert.equal(qEn.title, 'Start: Queue Ready');
    assert.equal(/stack/i.test(qEn.title + qEn.body), false, 'Queue EN narration must not reference Stack');
    assert.match(qEn.body, /FIFO/);

    const sAr = buildExplanation(null, true, 'ar', 'stack');
    assert.equal(sAr.title, 'البداية: المكدس جاهز');
    const sEn = buildExplanation(null, true, 'en', 'stack');
    assert.equal(sEn.title, 'Start: Stack Ready');

    const cAr = buildExplanation(null, true, 'ar', 'cpu');
    assert.match(cAr.title, /CPU|المعالج/);
    const cEn = buildExplanation(null, true, 'en', 'cpu');
    assert.match(cEn.title, /CPU Scheduling/);

    const wsSrc = fs.readFileSync('src/views/FreeWorkspaceView.jsx', 'utf8');
    assert.equal(
      wsSrc.includes('<StepExplanation currentEvent={activeQueueEvent} hasExecuted={true} lang={lang} componentType="queue" />'),
      true,
      'FreeWorkspaceView must pass componentType="queue" for Queue'
    );
    assert.equal(
      wsSrc.includes('<StepExplanation currentEvent={activeStackEvent} hasExecuted={true} lang={lang} componentType="stack" />'),
      true,
      'FreeWorkspaceView must pass componentType="stack" for Stack'
    );

    const studySrc = fs.readFileSync('src/views/LessonStudyView.jsx', 'utf8');
    assert.equal(
      studySrc.includes('buildExplanation(evt, true, lang, curriculum.id)'),
      true,
      'LessonStudyView live trace must pass curriculum.id to buildExplanation'
    );
  });

  it('consolidates duplicate Arena editor toolbars into one unified CodeEditor header with Reset (UX-10)', () => {
    const arenaWs = fs.readFileSync('src/components/arena/ArenaProblemWorkspace.jsx', 'utf8');
    const codeEditorSrc = fs.readFileSync('src/components/CodeEditor.jsx', 'utf8');

    // Filename should only appear once inside CodeEditor prop, not duplicated in a separate panel above it
    const slugPyMatches = arenaWs.match(/problem\.slug\}\.py/g) || [];
    assert.equal(slugPyMatches.length, 1, 'problem.slug.py must appear once (unified header), not duplicated');
    assert.equal(arenaWs.includes('hideLanguageBadge={true}'), true);
    assert.equal(arenaWs.includes('headerActions={'), true);
    assert.equal(arenaWs.includes('handleResetCode'), true);
    assert.equal(arenaWs.includes('handleRunSamples'), true);
    assert.equal(arenaWs.includes('handleSubmit'), true);

    assert.equal(codeEditorSrc.includes('headerActions = null'), true);
    assert.equal(codeEditorSrc.includes('hideLanguageBadge = false'), true);
    assert.equal(codeEditorSrc.includes('!hideLanguageBadge'), true);
  });

  it('uses adaptive Monaco sizing with ResizeObserver and layoutSignal without hardcoding 360px (UX-08)', () => {
    const arenaWs = fs.readFileSync('src/components/arena/ArenaProblemWorkspace.jsx', 'utf8');
    const ideSrc = fs.readFileSync('src/views/ContainerIdeView.jsx', 'utf8');
    const codeEditorSrc = fs.readFileSync('src/components/CodeEditor.jsx', 'utf8');
    const css = fs.readFileSync('src/styles/layouts.css', 'utf8');

    assert.equal(arenaWs.includes('height: 360'), false, 'Arena must not hardcode height: 360');
    assert.equal(ideSrc.includes('height: 360'), false, 'IDE must not hardcode height: 360');
    assert.equal(arenaWs.includes('className="workspace-editor-shell"'), true);
    assert.equal(ideSrc.includes('className="workspace-editor-shell"'), true);

    assert.equal(codeEditorSrc.includes('new ResizeObserver'), true);
    assert.equal(codeEditorSrc.includes('layoutSignal'), true);
    assert.equal(codeEditorSrc.includes('automaticLayout: true'), true);
    assert.equal(css.includes('.workspace-editor-shell'), true);
    assert.equal(css.includes('clamp(440px, calc(100dvh - 280px), 740px)'), true);
  });

  it('provides adaptive single-column tabbed panes at <=1023px while keeping editors mounted (UX-06)', () => {
    const arenaWs = fs.readFileSync('src/components/arena/ArenaProblemWorkspace.jsx', 'utf8');
    const ideSrc = fs.readFileSync('src/views/ContainerIdeView.jsx', 'utf8');
    const termSrc = fs.readFileSync('src/components/ide/IdeTerminalPanel.jsx', 'utf8');
    const css = fs.readFileSync('src/styles/layouts.css', 'utf8');

    assert.equal(css.includes('.arena-split-grid'), true);
    assert.equal(css.includes('.ide-split-grid'), true);
    assert.equal(css.includes('.workspace-pane-tabs'), true);
    assert.equal(css.includes('@media (max-width: 1023px)'), true);
    assert.equal(css.includes('.is-pane-hidden'), true);

    // Mounted panes preserve Monaco model/content across tab switches & terminal toggles
    assert.equal(arenaWs.includes('className="arena-split-grid"'), true);
    assert.equal(arenaWs.includes('is-pane-hidden'), true);
    assert.equal(ideSrc.includes('ide-split-grid'), true);
    assert.equal(ideSrc.includes('handleToggleTerminal'), true);
    assert.equal(termSrc.includes('ide-terminal-panel'), true);
    assert.equal(termSrc.includes('ide-terminal-output'), true);
    assert.equal(termSrc.includes('onToggleCollapse'), true);
  });

  it('tightens WorkspaceModeSwitcher to fit its content on desktop while staying full-width on narrow mobile', () => {
    const switcherSrc = fs.readFileSync('src/components/workspace/WorkspaceModeSwitcher.jsx', 'utf8');
    const css = fs.readFileSync('src/styles/layouts.css', 'utf8');

    assert.equal(switcherSrc.includes('ws-mode-switcher'), true);
    assert.equal(switcherSrc.includes("handleSelect('workspace')"), true);
    assert.equal(switcherSrc.includes("handleSelect('ide')"), true);
    assert.equal(css.includes('.ws-mode-switcher'), true);
    assert.equal(css.includes('width: fit-content;'), true);
    assert.equal(css.includes('align-self: flex-start;'), true);
  });
});
