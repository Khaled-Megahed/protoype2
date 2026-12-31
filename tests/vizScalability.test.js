import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import { projectIso, reconcileStableItems, unprojectIso } from '../src/components/viz3d/isoMath.js';
import {
  buildOverviewBlocks,
  buildOverviewBuckets,
  clampViewportTransform,
  computeAdaptiveWindowSize,
  computeArrayCompleteLayout,
  computeDynamicMaxZoom,
  computeQueueCompleteLayout,
  computeStackCompleteLayout,
  computeTrackedWindowStart,
  getArrayIsoCellWorld,
  getLodLevel,
  ZOOM_MAX,
  ZOOM_MIN,
  zoomAroundPoint,
} from '../src/components/viz3d/viewportMath.js';

describe('SIMULAR Visualization Complete Overview & Scalability', () => {
  it('clamps zoom and pan bounds with both default and dynamic maxZoom', () => {
    const lowZoom = clampViewportTransform({ zoom: 0.1, panX: 9999, panY: -9999, width: 800, height: 400 });
    assert.equal(lowZoom.zoom, ZOOM_MIN);
    assert.ok(lowZoom.panX <= 800 * 0.42 + 0.01);
    assert.ok(lowZoom.panY >= -400 * 0.42 - 0.01);

    const highDefault = clampViewportTransform({ zoom: 9, panX: 0, panY: 0, width: 800, height: 400 });
    assert.equal(highDefault.zoom, ZOOM_MAX);

    const highDynamic = clampViewportTransform({
      zoom: 16,
      maxZoom: computeDynamicMaxZoom(1000),
      panX: 0,
      panY: 0,
      width: 800,
      height: 400,
    });
    assert.equal(highDynamic.zoom, 16);

    const pivoted = zoomAroundPoint({
      panX: 0,
      panY: 0,
      zoom: 1,
      nextZoom: 2,
      cursorNormX: 0.35,
      cursorNormY: -0.25,
      width: 800,
      height: 400,
    });
    assert.equal(pivoted.zoom, 2);
    assert.ok(pivoted.panX > 0, 'Zooming around right cursor shifts panX right');
    assert.ok(pivoted.panY < 0, 'Zooming around upper cursor shifts panY up');

    assert.equal(getLodLevel(0.65), 'overview');
    assert.equal(getLodLevel(1.0), 'normal');
    assert.equal(getLodLevel(1.5), 'detail');
  });

  it('scales maxZoom dynamically so deep inspection remains readable up to 10,000+ elements', () => {
    assert.equal(computeDynamicMaxZoom(8), 2.8);
    assert.equal(computeDynamicMaxZoom(50), 5);
    assert.equal(computeDynamicMaxZoom(100), 9);
    assert.equal(computeDynamicMaxZoom(500), 18);
    assert.equal(computeDynamicMaxZoom(1000), 18);
    assert.equal(computeDynamicMaxZoom(10000), 36);
  });

  it('computes complete-overview layouts representing 100% of elements for n=8..10,000', () => {
    for (const n of [8, 50, 100, 500, 1000, 10000]) {
      const sLayout = computeStackCompleteLayout(n, { width: 560, height: 410 });
      assert.equal(sLayout.count, n);
      assert.ok(sLayout.stepY > 0);
      if (n <= 16) assert.equal(sLayout.tier, 'hero');
      else if (n <= 120) assert.equal(sLayout.tier, 'compact');
      else assert.equal(sLayout.tier, 'dense');

      const aLayout = computeArrayCompleteLayout(n, { width: 760, height: 350 });
      assert.equal(aLayout.count, n);
      if (n <= 12) assert.equal(aLayout.tier, 'hero');
      else if (n <= 360) assert.equal(aLayout.tier, 'isoSvg');
      else assert.equal(aLayout.tier, 'isoCanvas');

      if (aLayout.tier !== 'hero') {
        assert.ok(aLayout.rows * aLayout.cols >= n, `n=${n}: isometric tray must hold all elements`);
        assert.ok(aLayout.isoUnit > 0, `n=${n}: isoUnit must be positive`);
        const first = getArrayIsoCellWorld(aLayout, 0);
        const last = getArrayIsoCellWorld(aLayout, n - 1);
        assert.ok(first.row === 0 && first.col === 0);
        assert.ok(last.row >= first.row);

        // Verify exact inverse isometric round-trip for hit-testing across camera presets
        for (const pitchDeg of [19, 30, 42]) {
          const p = projectIso(last.x, last.y, 0, { unit: aLayout.isoUnit, pitchDeg, yawDeg: 0 });
          const inv = unprojectIso(p.sx, p.sy, { unit: aLayout.isoUnit, pitchDeg, yawDeg: 0 });
          assert.ok(Math.abs(inv.x - last.x) < 0.08 && Math.abs(inv.y - last.y) < 0.08);
        }
      }

      if (n <= 1000) {
        const qLayout = computeQueueCompleteLayout(n, { width: 720, height: 350 });
        assert.equal(qLayout.count, n);
        if (n <= 10) {
          assert.equal(qLayout.tier, 'hero');
        } else {
          assert.equal(qLayout.positions.length, n, `n=${n}: queue must allocate a position for every person`);
          assert.equal(qLayout.positions[0].idx, 0);
          assert.equal(qLayout.positions[n - 1].idx, n - 1);
          assert.ok(qLayout.tier === 'serpentine' || qLayout.tier === 'dense');
        }
      }
    }
  });

  it('reconciles 1,000 items in O(n) while preserving unique IDs for duplicates', () => {
    const prevVals = Array.from({ length: 1000 }, (_, i) => i % 25);
    const idRef = { current: 0 };
    const initial = reconcileStableItems([], prevVals, idRef, 'p');
    assert.equal(initial.length, 1000);
    assert.equal(new Set(initial.map((x) => x.id)).size, 1000);

    const shifted = prevVals.slice(1).concat([999]);
    const t0 = performance.now();
    const next = reconcileStableItems(initial, shifted, idRef, 'p');
    const elapsedMs = performance.now() - t0;

    assert.equal(next.length, 1000);
    assert.equal(new Set(next.map((x) => x.id)).size, 1000);
    assert.equal(next[0].id, initial[1].id);
    assert.ok(elapsedMs < 50, `Expected O(n) reconciliation < 50ms, got ${elapsedMs.toFixed(1)}ms`);
  });

  it('keeps existing adaptive window and overview helpers backward-compatible', () => {
    assert.equal(computeAdaptiveWindowSize(320, { mode: 'array' }), 5);
    assert.equal(computeAdaptiveWindowSize(1200, { mode: 'array' }), 11);
    assert.equal(computeTrackedWindowStart({ totalCount: 8, windowSize: 11, focusIndex: 5 }), 0);

    const arr = Array.from({ length: 500 }, (_, i) => i * 2);
    const buckets = buildOverviewBuckets(arr, { maxBuckets: 96, low: 100, high: 400, focusIndex: 250, foundIndex: 250 });
    assert.ok(buckets.length <= 96 && buckets.some((b) => b.state === 'found'));
    const blocks = buildOverviewBlocks(arr, { maxBlocks: 36, low: 100, high: 400, mid: 250, foundIndex: 250 });
    assert.ok(blocks.length <= 36 && blocks.some((b) => b.isFound));
  });

  it('removes element hiding/slicing from all 4 viz3d scenes and wires Complete Overview', () => {
    const stageSrc = fs.readFileSync('src/components/viz3d/IsoStage.jsx', 'utf8');
    const searchSrc = fs.readFileSync('src/components/viz3d/scenes/SearchScene3D.jsx', 'utf8');
    const stackSrc = fs.readFileSync('src/components/viz3d/scenes/StackScene3D.jsx', 'utf8');
    const queueSrc = fs.readFileSync('src/components/viz3d/scenes/QueueScene3D.jsx', 'utf8');
    const cpuSrc = fs.readFileSync('src/components/viz3d/scenes/CpuScene3D.jsx', 'utf8');
    const wsSrc = fs.readFileSync('src/views/FreeWorkspaceView.jsx', 'utf8');
    const dockSrc = fs.readFileSync('src/components/workspace/WorkspaceControlDock.jsx', 'utf8');

    // Stage supports dynamic maxZoom, jump input, Focus active, Fit view, and synchronized canvas
    assert.equal(stageSrc.includes('ResizeObserver'), true);
    assert.equal(stageSrc.includes('zoomAroundPoint'), true);
    assert.equal(stageSrc.includes('onJumpToIndex'), true);
    assert.equal(stageSrc.includes('onFocusActive'), true);
    assert.equal(stageSrc.includes('renderCanvas'), true);
    assert.equal(stageSrc.includes('Fit view'), true);

    // StackScene3D: ZERO slicing or hidden plate badges
    assert.equal(stackSrc.includes('items.slice('), false, 'StackScene3D must never slice plates');
    assert.equal(stackSrc.includes('hiddenAbove'), false);
    assert.equal(stackSrc.includes('hiddenBelow'), false);
    assert.equal(stackSrc.includes('computeStackCompleteLayout'), true);
    assert.equal(stackSrc.includes('data-idx={idx}'), true);

    // QueueScene3D: ZERO slicing or crowd-hiding badges
    assert.equal(queueSrc.includes('items.slice('), false, 'QueueScene3D must never slice people');
    assert.equal(queueSrc.includes('CrowdClusterBadge'), false);
    assert.equal(queueSrc.includes('computeQueueCompleteLayout'), true);
    assert.equal(queueSrc.includes('data-idx={idx}'), true);

    // SearchScene3D: ZERO slicing, ZERO 36-block aggregation, TRUE 3D isometric tray at ALL sizes
    assert.equal(searchSrc.includes('arr.slice('), false, 'SearchScene3D must never slice elements');
    assert.equal(searchSrc.includes('buildOverviewBlocks'), false, 'SearchScene3D must not aggregate away elements');
    assert.equal(searchSrc.includes('computeArrayCompleteLayout'), true);
    assert.equal(searchSrc.includes('isoSvg'), true);
    assert.equal(searchSrc.includes('isoCanvas'), true);
    assert.equal(searchSrc.includes('unprojectIso'), true);
    assert.equal(searchSrc.includes('drawBlock3DCanvas'), true);
    assert.equal(searchSrc.includes('renderCanvas'), true);

    // CpuScene3D: ZERO dropped processes or +N hiding badges
    assert.equal(cpuSrc.includes('readyQueue.length > 4'), false, 'CpuScene3D must show all READY processes');
    assert.equal(cpuSrc.includes('doneList.length > 5'), false, 'CpuScene3D must show all DONE processes');
    assert.equal(cpuSrc.includes('stationSlotOffset'), true);

    // Bottom Bar provides dynamic numeric batch-add (n) and random array length input (no +50/+100/+500)
    assert.equal(dockSrc.includes('ws-dock-count-input'), true);
    assert.equal(dockSrc.includes('onStackPushBatch'), true);
    assert.equal(dockSrc.includes('onQueueEnqueueBatch'), true);
    assert.equal(dockSrc.includes('maxRandomLen = 10000'), true);
    assert.equal(wsSrc.includes('+50'), false);
    assert.equal(wsSrc.includes('+100'), false);
    assert.equal(wsSrc.includes('+500'), false);
    assert.equal(dockSrc.includes('+50'), false);
    assert.equal(dockSrc.includes('+100'), false);
    assert.equal(dockSrc.includes('+500'), false);
  });
});
