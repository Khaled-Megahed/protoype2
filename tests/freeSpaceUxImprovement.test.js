import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';

const wsSrc = fs.readFileSync('src/views/FreeWorkspaceView.jsx', 'utf8');
const dockSrc = fs.readFileSync('src/components/workspace/WorkspaceControlDock.jsx', 'utf8');
const memEngineSrc = fs.readFileSync('src/engine/workspaceMemory.js', 'utf8');
const cmpSrc = fs.readFileSync('src/components/workspace/WorkspaceCompareCanvas.jsx', 'utf8');
const topicsSrc = fs.readFileSync('src/components/workspace/workstationTopics.js', 'utf8');
const layoutsCss = fs.readFileSync('src/styles/layouts.css', 'utf8');
const refCss = fs.readFileSync('src/styles/reference-layout.css', 'utf8');
const appSrc = fs.readFileSync('src/App.jsx', 'utf8');
const headerSrc = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');
const footerSrc = fs.readFileSync('src/components/AppFooter.jsx', 'utf8');
const routerSrc = fs.readFileSync('src/utils/urlRouter.js', 'utf8');
const landingSrc = fs.readFileSync('src/views/LandingView.jsx', 'utf8');
const homeSrc = fs.readFileSync('src/views/StudentHomeView.jsx', 'utf8');

describe('Free Space Progressive Disclosure & Removals', () => {
  it('removes the Tools popup/drawer and forbidden tools (Swap, Reverse, +N) while relocating retained tools (+10, Mix, etc.) directly into the Bottom Bar', () => {
    for (const removed of [
      'ws-tools-drawer',
      'ws-tools-backdrop',
      'toolsOpen',
      'closeToolsDrawer',
      'ws-tools-trigger',
      'ws-tools-sheet-handle',
      'Swap Top 2',
      'handleStackSwapTop',
      'handleStackReverse',
      'handleQueueReverse',
      'handleArrayReverse',
      '+50',
      '+100',
      '+500',
    ]) {
      assert.equal(wsSrc.includes(removed), false, `FreeWorkspaceView must not contain "${removed}"`);
      assert.equal(dockSrc.includes(removed), false, `WorkspaceControlDock must not contain "${removed}"`);
    }

    for (const removedCss of ['.ws-tools-drawer', '.ws-tools-backdrop', '.ws-tools-trigger', '.ws-tools-sheet-handle']) {
      assert.equal(refCss.includes(removedCss), false, `reference-layout.css must not contain "${removedCss}"`);
    }

    // Removed secondary tool controls per latest Bottom Bar refinement
    for (const removedControl of [
      'ws-dock-sorted-toggle',
      'randomSorted',
      'مفقود (-1)',
      'Missing (-1)',
      'onMissingTarget',
      'ws-dock-size-select',
    ]) {
      assert.equal(dockSrc.includes(removedControl), false, `WorkspaceControlDock must not contain "${removedControl}"`);
      assert.equal(wsSrc.includes(removedControl), false, `FreeWorkspaceView must not contain "${removedControl}"`);
    }
    assert.equal(dockSrc.includes('مرتّبة'), false, 'WorkspaceControlDock must not contain removed Sorted checkbox');
    assert.equal(dockSrc.includes('Clear Stack'), false, 'Duplicate reload-icon Clear Stack button must be removed');
    assert.equal(dockSrc.includes('Clear Queue'), false, 'Duplicate reload-icon Clear Queue button must be removed');
    assert.equal(dockSrc.includes('Clear both'), false, 'Duplicate reload-icon Clear both button must be removed');

    // Retained tools live directly inside the Bottom Bar (no popup)
    for (const retained of [
      'ws-dock-tools-row',
      'ws-dock-saved',
      'ws-dock-cpu-chips',
      'ws-dock-batch-add',
      'ws-dock-count-input',
      'onStackPushBatch',
      'onQueueEnqueueBatch',
      'onClearArray',
      'onCpuClearProcesses',
      'Trash2',
      'تفريغ',
      'Empty',
      'Mix',
      'onStackIsEmpty',
      'onQueueRear',
      'onQueueIsEmpty',
      'onShuffleArray',
    ]) {
      assert.equal(dockSrc.includes(retained), true, `WorkspaceControlDock must contain "${retained}"`);
    }
    assert.equal(wsSrc.includes('handleArrayShuffle'), true);
    assert.equal(refCss.includes('.ws-dock-tools-row'), true);
  });

  it('removes Algorithm Details, complexity, and explanatory narration completely from Free Space', () => {
    assert.equal(wsSrc.includes('ws-controls-footer'), false);
    assert.equal(wsSrc.includes('OperationResultPill'), true);
    assert.equal(dockSrc.includes('ws-inline-target'), true);

    const combinedUi = [wsSrc, dockSrc, cmpSrc, topicsSrc].join('\n');
    for (const forbidden of [
      'buildExplanation',
      'StepExplanation',
      'StepFeedbackStrip',
      'CompactStepNote',
      'ws-algo-details',
      'تفاصيل الخوارزمية',
      'Algorithm Details',
      'Time Complexity',
      'Space Complexity',
      'O(log n)',
      'summaryAr:',
      'summaryEn:',
      'ws-mem-formula',
      'ws-mem-diff',
      'خلاصة السباق',
      'غير استباقي',
      'استباقي',
      'تم ترتيب نسخة للبحث الثنائي',
      'مصفوفة كبيرة (شريط افتراضي)',
    ]) {
      assert.equal(combinedUi.includes(forbidden), false, `Free Space must not contain "${forbidden}"`);
    }

    assert.equal(topicsSrc.includes("ar: 'Stack'"), true);
    assert.equal(topicsSrc.includes("ar: 'Queue'"), true);
    assert.equal(topicsSrc.includes("ar: 'Linear Search'"), true);
    assert.equal(topicsSrc.includes("ar: 'Binary Search'"), true);
    assert.equal(topicsSrc.includes("ar: 'CPU Scheduling'"), true);
    assert.equal(layoutsCss.includes('.ws-mem-formula'), false);
    assert.equal(layoutsCss.includes('.ws-mem-diff'), false);
    assert.equal(refCss.includes('.ws-step-feedback'), false);
    assert.equal(refCss.includes('.ws-algo-'), false);
  });

  it('uses 3D isometric Scene3DRenderer without duplicate Array/Queue/Stack text strips or persistent idle instructions', () => {
    assert.equal(wsSrc.includes('Scene3DRenderer'), true);
    assert.equal(cmpSrc.includes('Scene3DRenderer'), true);
    assert.equal(wsSrc.includes('viz-snapshot-strip'), false);
    assert.equal(wsSrc.includes('<SceneRenderer'), false);
    assert.equal(cmpSrc.includes('<SceneRenderer'), false);
    assert.equal(wsSrc.includes('if (!event) return null;'), true);
    assert.equal(wsSrc.includes('WorkspaceControlDock'), true);
    assert.equal(wsSrc.includes('showBinarySortedNotice'), true);
    assert.equal(wsSrc.includes('Binary Search works only on a sorted array'), true);
    assert.equal(wsSrc.includes('Binary Search يعمل على مصفوفة مرتّبة فقط'), true);
    assert.equal(wsSrc.includes('ws-stage-notice'), true);
    assert.equal(wsSrc.includes("if (normalized === 'binary-search' && parsed.ok && !isParsedSorted)"), true);

    // No redundant floating corner telemetry badges on 3D scenes
    for (const sceneFile of [
      'src/components/viz3d/scenes/CpuScene3D.jsx',
      'src/components/viz3d/scenes/SearchScene3D.jsx',
      'src/components/viz3d/scenes/StackScene3D.jsx',
      'src/components/viz3d/scenes/QueueScene3D.jsx',
    ]) {
      const sceneSrc = fs.readFileSync(sceneFile, 'utf8');
      assert.equal(sceneSrc.includes('headerStart={headerStart}'), false, `${sceneFile} must not render headerStart badges`);
      assert.equal(sceneSrc.includes('target = {target}'), false, `${sceneFile} must not render target telemetry badge`);
      assert.equal(sceneSrc.includes('t = {currentTime}'), false, `${sceneFile} must not render time telemetry badge`);
      assert.equal(sceneSrc.includes("isLinear ? 'LINEAR' : 'BINARY'"), false, `${sceneFile} must not render LINEAR/BINARY badge`);
    }
    assert.equal(dockSrc.includes('ws-essential-bar'), true);
    assert.equal(dockSrc.includes('ws-control-dock'), true);
    assert.equal(wsSrc.includes('ws-stage-layout'), true);
  });

  it('consolidates primary controls into Unified Control Dock with full-viewport workspace layout', () => {
    const tokensCss = fs.readFileSync('src/styles/tokens.css', 'utf8');
    assert.equal(appSrc.includes('app-shell--workspace'), true);
    assert.equal(appSrc.includes('page-container--workspace'), true);
    assert.equal(wsSrc.includes('ws-viz-region'), true);
    assert.equal(wsSrc.includes('<SpeedControl'), false, 'SpeedControl must be centralized in WorkspaceControlDock');
    assert.equal(wsSrc.includes('<TimelineControls'), false, 'TimelineControls must be centralized in WorkspaceControlDock');
    assert.equal(cmpSrc.includes('<TimelineControls'), false, 'Compare canvas must not duplicate TimelineControls');
    assert.equal(dockSrc.includes('<SpeedControl'), true);
    assert.equal(dockSrc.includes('const showSpeedControl = Boolean(usesTimeline);'), true);
    assert.equal(dockSrc.includes('const showPlaybackGroup = showSpeedControl || Boolean(statusSlot);'), true);
    assert.equal(dockSrc.includes('{showSpeedControl && ('), true);
    assert.equal(dockSrc.includes('{showPlaybackGroup && ('), true);
    assert.equal(dockSrc.includes("window.addEventListener('keydown', handleGlobalKeyDown)"), true);
    assert.equal(dockSrc.includes("e.code !== 'Space'"), true);
    assert.equal(dockSrc.includes('ws-dock-scrubber'), true);
    assert.equal(refCss.includes('max-width: 1120px'), false, 'Legacy 1120px narrow stage cap must be removed');
    assert.equal(refCss.includes('.page-container.page-container--workspace'), true);
    assert.equal(refCss.includes('.ws-control-dock'), true);

    // Unified Studio Craft visual language tokens (surfaces) + shared SIMULAR button system
    assert.equal(tokensCss.includes('--studio-cell-grad'), true);
    assert.equal(tokensCss.includes('--studio-dock-bg'), true);
    assert.equal(refCss.includes('SIMULAR Studio Craft'), true);

    for (const override of [
      ':is(.fs-topbar, .ws-control-dock) .btn--primary',
      ':is(.fs-topbar, .ws-control-dock) .btn--subtle',
      '.ws-control-dock .btn--push',
      '.ws-control-dock .btn--pop',
      '.ws-control-dock .btn--peek',
      '.ws-control-dock .btn--check',
      '.ws-control-dock .speed-ctrl-trigger.is-turbo',
      '.ws-control-dock .segmented-btn.is-active',
    ]) {
      assert.equal(refCss.includes(override), false, `Free Space must reuse shared button CSS instead of "${override}"`);
    }
  });

  it('completely removes Memory / RAM Visualization from Free Space and Compare Mode while preserving shared engine', () => {
    assert.equal(fs.existsSync('src/components/workspace/WorkspaceMemoryPanel.jsx'), false);
    assert.equal(fs.existsSync('src/engine/workspaceMemory.js'), true, 'Shared workspaceMemory.js must remain for Practice');

    for (const forbidden of [
      'WorkspaceMemoryPanel',
      'showMemory',
      'ws-memory-dock',
      'ws-topbar-mem-btn',
      'stackMemory',
      'queueMemory',
      'arrayBaseAddr',
      'arrayStride',
      'Memory Map',
      'ram-strip',
    ]) {
      assert.equal(wsSrc.includes(forbidden), false, `FreeWorkspaceView must not contain "${forbidden}"`);
      assert.equal(cmpSrc.includes(forbidden), false, `WorkspaceCompareCanvas must not contain "${forbidden}"`);
      assert.equal(dockSrc.includes(forbidden), false, `WorkspaceControlDock must not contain "${forbidden}"`);
    }

    for (const forbiddenCss of ['.ws-mem-panel', '.ws-memory-dock', '.ws-topbar-mem-btn', '.ws-pcb-card']) {
      assert.equal(refCss.includes(forbiddenCss), false, `reference-layout.css must not contain "${forbiddenCss}"`);
    }
  });

  it('completely removes Edit Element and Command Sequence features, parser, and styles', () => {
    assert.equal(fs.existsSync('src/components/workspace/WorkspaceCommandBar.jsx'), false);
    for (const token of [
      'WorkspaceCommandBar',
      'handleRunCommands',
      'executeSingleCommand',
      'isScriptRunning',
      'تعديل عنصر',
      'Edit Element',
      'تسلسل الأوامر',
      'Command Script',
      'arrMutIdx',
      'arrMutVal',
      'arrSwapJ',
      'handleArraySet',
      'handleArrayInsert',
      'handleArrayDelete',
      'handleArraySwap',
      'ws-array-mutate-grid',
    ]) {
      assert.equal(wsSrc.includes(token), false, `FreeWorkspaceView must not contain "${token}"`);
    }
    assert.equal(memEngineSrc.includes('parseWorkspaceCommands'), false);
    assert.equal(layoutsCss.includes('.ws-cmd-'), false);
    assert.equal(layoutsCss.includes('.ws-array-mutate-grid'), false);
    assert.equal(refCss.includes('.ws-cmd-'), false);
  });

  it('completely removes the standalone Python IDE files, routes, and user-facing links', () => {
    for (const deleted of [
      'src/views/ContainerIdeView.jsx',
      'src/components/ide/IdeTerminalPanel.jsx',
      'src/ide/containerIdeClient.js',
      'src/components/workspace/WorkspaceModeSwitcher.jsx',
    ]) {
      assert.equal(fs.existsSync(deleted), false, `Expected ${deleted} to be deleted`);
    }

    assert.equal(appSrc.includes('ContainerIdeView'), false);
    assert.equal(appSrc.includes("activeView === 'ide'"), false);
    assert.equal(headerSrc.includes("activeView === 'ide'"), false);
    assert.equal(footerSrc.includes("onNavigate('ide')"), false);
    assert.equal(routerSrc.includes("'ide'"), false);
    assert.equal(landingSrc.includes("onNavigate('ide')"), false);
    assert.equal(landingSrc.includes('Python IDE'), false);
    assert.equal(homeSrc.includes("onNavigate?.('ide')"), false);
    assert.equal(wsSrc.includes('WorkspaceModeSwitcher'), false);
  });

  it('removes text-based operation history, output logs, and array snapshot records while preserving Undo/Redo and Saved Experiments', () => {
    for (const forbidden of [
      'Stack Out:',
      'Queue Out:',
      'compareDsLog',
      'ws-compare-ds-strip',
      'ws-compare-order',
      'stackHistory',
      'queueHistory',
      'ws-dock-history-nav',
      'ws-dock-step-badge',
      'ws-large-array-pill',
    ]) {
      assert.equal(wsSrc.includes(forbidden), false, `FreeWorkspaceView must not contain "${forbidden}"`);
      assert.equal(cmpSrc.includes(forbidden), false, `WorkspaceCompareCanvas must not contain "${forbidden}"`);
      assert.equal(dockSrc.includes(forbidden), false, `WorkspaceControlDock must not contain "${forbidden}"`);
      assert.equal(refCss.includes(forbidden), false, `reference-layout.css must not contain "${forbidden}"`);
      assert.equal(layoutsCss.includes(forbidden), false, `layouts.css must not contain "${forbidden}"`);
    }

    assert.equal(wsSrc.includes('handleStackUndo'), true);
    assert.equal(wsSrc.includes('handleQueueUndo'), true);
    assert.equal(wsSrc.includes('handleArrayUndo'), true);
    assert.equal(wsSrc.includes('OperationResultPill'), true);
    assert.equal(wsSrc.includes('handleSave'), true);
    assert.equal(wsSrc.includes('handleLoad'), true);
  });

  it('keeps Chat with Simo floating FAB consistent on desktop and reserves dock-only margin clearance on Free Space', () => {
    assert.equal(appSrc.includes('useHeaderSimo'), false, 'Free Space desktop must not override Simo into header');
    assert.equal(appSrc.includes('showSimoLauncher={isCompactViewport}'), true);
    assert.equal(appSrc.includes('hideFloatingFab={isCompactViewport}'), true);
    assert.equal(
      refCss.includes('margin-inline-end: max(0px, calc(58px'),
      true,
      'Desktop Free Space must reserve margin-inline-end on .ws-control-dock so the entire dock card stops cleanly before the Simo FAB'
    );
  });

  it('makes Compare Mode exclusively button-driven via a context-aware selection popover with primary-first ordering and scope controls', async () => {
    const pickerPath = 'src/components/workspace/WorkspaceComparePicker.jsx';
    assert.equal(fs.existsSync(pickerPath), true);
    const comparePickerSrc = fs.readFileSync(pickerPath, 'utf8');
    const topicPickerSrc = fs.readFileSync('src/components/workspace/WorkspaceTopicPicker.jsx', 'utf8');

    assert.equal(wsSrc.includes('WorkspaceComparePicker'), true);
    assert.equal(wsSrc.includes('handleStartCompare'), true);
    assert.equal(wsSrc.includes('handleExitCompare'), true);
    assert.equal(comparePickerSrc.includes('getComparisonContext'), true);
    assert.equal(comparePickerSrc.includes('ws-compare-popover'), true);
    assert.equal(topicPickerSrc.includes('WORKSTATION_COMPARISONS'), false, 'Comparisons must only enter through Compare button');
    assert.equal(topicPickerSrc.includes('ws-topic-group--compare'), false);

    assert.equal(cmpSrc.includes('primarySide'), true);
    assert.equal(dockSrc.includes('compareDsScope'), true);
    assert.equal(dockSrc.includes('ws-compare-scope'), true);
    assert.equal(refCss.includes('.ws-compare-popover'), true);
    assert.equal(refCss.includes('.ws-compare-scope'), true);

    const { getComparisonContext } = await import('../src/components/workspace/workstationTopics.js');
    assert.deepEqual(
      getComparisonContext('stack').candidates.map((c) => c.id),
      ['queue']
    );
    assert.deepEqual(
      getComparisonContext('queue').candidates.map((c) => c.id),
      ['stack']
    );
    assert.deepEqual(
      getComparisonContext('linear-search').candidates.map((c) => c.id),
      ['binary-search']
    );
    assert.deepEqual(
      getComparisonContext('binary-search').candidates.map((c) => c.id),
      ['linear-search']
    );
    assert.deepEqual(
      getComparisonContext('cpu', { cpuAlgo: 'fcfs' }).candidates.map((c) => c.id),
      ['rr']
    );
    assert.deepEqual(
      getComparisonContext('cpu', { cpuAlgo: 'rr' }).candidates.map((c) => c.id),
      ['fcfs']
    );
    assert.equal(getComparisonContext('unknown').candidates.length, 0);

    // Consistency polish: dynamic Compare label, mobile RTL popover fix, gated Stack push entrance
    const stackSceneSrc = fs.readFileSync('src/components/viz3d/scenes/StackScene3D.jsx', 'utf8');
    assert.equal(topicPickerSrc.includes('displayLabelOverride'), true);
    assert.equal(wsSrc.includes('compareDisplayLabel'), true);
    assert.equal(layoutsCss.includes('inset-inline: 12px;'), true);
    assert.equal(stackSceneSrc.includes('isPush && opSeq > 0 && isTop'), true);
  });

  it('preserves brand hygiene (no third-party reference brand names or #0077ff leaks)', () => {
    const combined = [wsSrc, dockSrc, cmpSrc, refCss].join('\n');
    assert.equal(/coddy/i.test(combined), false);
    assert.equal(/#0077ff/i.test(combined), false);
  });
});
