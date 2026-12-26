import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const wsSrc = fs.readFileSync('src/views/FreeWorkspaceView.jsx', 'utf8');
const ideSrc = fs.readFileSync('src/views/ContainerIdeView.jsx', 'utf8');
const termSrc = fs.readFileSync('src/components/ide/IdeTerminalPanel.jsx', 'utf8');
const cmdSrc = fs.readFileSync('src/components/workspace/WorkspaceCommandBar.jsx', 'utf8');
const editorSrc = fs.readFileSync('src/components/CodeEditor.jsx', 'utf8');
const refCss = fs.readFileSync('src/styles/reference-layout.css', 'utf8');

describe('Free Space (Visual Lab & Python IDE) UX Improvements', () => {
  it('unifies topbar chrome across Visual Lab and Python IDE and removes redundant static label', () => {
    assert.equal(wsSrc.includes('ws-topbar fs-topbar'), true);
    assert.equal(wsSrc.includes('ws-topbar-title'), false);
    assert.equal(ideSrc.includes('ws-topbar fs-topbar fs-ide-topbar'), true);
    assert.equal(ideSrc.includes('<h1 className="sr-only">'), true);
    assert.equal(refCss.includes('.fs-topbar.ws-topbar'), true);
    assert.equal(refCss.includes('.sr-only'), true);
  });

  it('removes duplicate SpeedControl and duplicate primary Play button in timeline-driven Visual Lab modes', () => {
    assert.equal(wsSrc.includes('const usesTimelineBar ='), true);
    assert.equal(wsSrc.includes('{!usesTimelineBar && ('), true);
    assert.equal(wsSrc.includes('timeline.currentStep > 0 && !timeline.isPlaying'), true);
    assert.equal(wsSrc.includes('تشغيل كامل'), false);
  });

  it('applies progressive disclosure for power-user Visual Lab controls and Command Script', () => {
    assert.equal(wsSrc.includes('function WsDisclosure('), true);
    assert.equal(wsSrc.includes('className="ws-disclosure-trigger"'), true);
    assert.equal(wsSrc.includes('aria-expanded={open}'), true);
    assert.equal(wsSrc.includes('fs-quick-array-row'), true);
    assert.equal(wsSrc.includes('collapsible={true}'), true);
    assert.equal(wsSrc.includes('defaultOpen={false}'), true);
    assert.equal(cmdSrc.includes('collapsible = false'), true);
    assert.equal(cmdSrc.includes('aria-expanded={isOpen}'), true);
    assert.equal(cmdSrc.includes('ws-cmd-toggle'), true);
  });

  it('consolidates Python IDE header, file bar, runtime pill, keyboard save, and mobile auto-switch on Run', () => {
    assert.equal(editorSrc.includes('hideHeader = false'), true);
    assert.equal(editorSrc.includes('{!hideHeader && ('), true);
    assert.equal(ideSrc.includes('hideHeader={true}'), true);
    assert.equal(ideSrc.includes('fs-ide-editor-card'), true);
    assert.equal(ideSrc.includes('fs-ide-filebar'), true);
    assert.equal(ideSrc.includes('showAddFileInput'), true);
    assert.equal(ideSrc.includes('fs-runtime-pill'), true);
    assert.equal(ideSrc.includes('fs-runtime-details'), true);
    assert.equal(ideSrc.includes('alert-box--warning'), false);
    assert.equal(ideSrc.includes('<bdi dir="ltr" className="font-mono fs-runtime-reason">'), true);
    assert.equal(ideSrc.includes("setMobilePane('terminal')"), true);
    assert.equal(ideSrc.includes('handleClearTerminal'), true);
    assert.equal(ideSrc.includes('handleEditorKeyDown'), true);
    assert.equal(ideSrc.includes('hasInputCall={/\\binput\\s*\\(/.test(activeFile.content)}'), true);
  });

  it('fixes terminal RTL empty-state bidi rendering and adds Clear output and collapsible stdin', () => {
    assert.equal(termSrc.includes('ide-terminal-empty'), true);
    assert.equal(termSrc.includes("dir={isAr ? 'rtl' : 'ltr'}"), true);
    assert.equal(termSrc.includes('onClear = null'), true);
    assert.equal(termSrc.includes('hasInputCall = false'), true);
    assert.equal(termSrc.includes('ide-stdin-toggle'), true);
    assert.equal(termSrc.includes('aria-expanded={stdinOpen}'), true);
    assert.equal(refCss.includes('.ide-terminal-empty'), true);
    assert.equal(refCss.includes('.ide-stdin-toggle'), true);
  });

  it('preserves brand hygiene (no third-party reference brand names or #0077ff leaks) in Free Space edits', () => {
    const combined = [wsSrc, ideSrc, termSrc, cmdSrc, editorSrc, refCss].join('\n');
    assert.equal(/coddy/i.test(combined), false);
    assert.equal(/#0077ff/i.test(combined), false);
  });
});
