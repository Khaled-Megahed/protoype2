import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildPrismFaces,
  buildRoundedPrismFaces,
  CAMERA_PRESETS,
  computeSceneViewBox,
  computeVisibleWindow,
  getCameraPreset,
  isoFrontApronTransform,
  isoTopTextTransform,
  projectIso,
  reconcileStableItems,
} from '../src/components/viz3d/isoMath.js';

describe('SIMULAR viz3d Isometric 3D Engine', () => {
  it('defines 3 camera presets and projects 3D coordinates consistently with yaw clamping', () => {
    assert.equal(CAMERA_PRESETS.length, 3);
    assert.equal(getCameraPreset('elevated').pitchDeg, 42);
    assert.equal(getCameraPreset('missing').id, 'iso');

    const base = projectIso(0, 0, 0, { unit: 40, pitchDeg: 30, yawDeg: 0 });
    assert.deepEqual(base, { sx: 0, sy: 0 });

    // Higher +Z always projects higher on screen (smaller sy)
    const lifted = projectIso(0, 0, 1, { unit: 40, pitchDeg: 30, yawDeg: 0 });
    assert.ok(lifted.sy < base.sy, 'Positive Z must lift upward on screen');

    // +X moves right-down; +Y moves left-down
    const right = projectIso(1, 0, 0, { unit: 40, pitchDeg: 30 });
    const left = projectIso(0, 1, 0, { unit: 40, pitchDeg: 30 });
    assert.ok(right.sx > 0 && right.sy > 0);
    assert.ok(left.sx < 0 && left.sy > 0);

    // Yaw is safely clamped to avoid flipping the diagram
    const clampedHigh = projectIso(1, 1, 0, { unit: 40, yawDeg: 99 });
    const maxAllowed = projectIso(1, 1, 0, { unit: 40, yawDeg: 16 });
    assert.deepEqual(clampedHigh, maxAllowed);
  });

  it('builds complete multi-pass prism faces with altitude-aware shadows', () => {
    const ground = buildPrismFaces({ x: 0, y: 0, z: 0, w: 1, d: 1, h: 0.5, unit: 40 });
    const floating = buildPrismFaces({ x: 0, y: 0, z: 1.5, w: 1, d: 1, h: 0.5, unit: 40 });

    for (const key of ['shadow', 'left', 'right', 'top', 'bevel', 'outline']) {
      assert.equal(typeof ground[key], 'string');
      assert.ok(ground[key].startsWith('M'), `${key} must be a valid SVG path`);
    }
    assert.ok(floating.shadowOpacity < ground.shadowOpacity, 'Higher prism shadow should soften');
    assert.notEqual(floating.shadow, ground.shadow, 'Higher prism shadow should shift');
    assert.ok(floating.topCenter.sy < ground.topCenter.sy);
  });

  it('bounds visible 3D window to O(1) items for large arrays', () => {
    const small = computeVisibleWindow(8, 3, 11);
    assert.deepEqual(small, {
      start: 0,
      end: 8,
      hasLeftMore: false,
      hasRightMore: false,
      hiddenLeft: 0,
      hiddenRight: 0,
    });

    const largeMid = computeVisibleWindow(10000, 5000, 11);
    assert.equal(largeMid.end - largeMid.start, 11);
    assert.equal(largeMid.hasLeftMore, true);
    assert.equal(largeMid.hasRightMore, true);
    assert.equal(largeMid.hiddenLeft, largeMid.start);
    assert.equal(largeMid.hiddenRight, 10000 - largeMid.end);

    const largeStart = computeVisibleWindow(10000, 0, 11);
    assert.equal(largeStart.start, 0);
    assert.equal(largeStart.end, 11);
    assert.equal(largeStart.hasLeftMore, false);
    assert.equal(largeStart.hasRightMore, true);

    const largeEnd = computeVisibleWindow(10000, 9999, 11);
    assert.equal(largeEnd.start, 9989);
    assert.equal(largeEnd.end, 10000);
    assert.equal(largeEnd.hasRightMore, false);
  });

  it('computes safely clamped SVG viewBox framing', () => {
    const def = computeSceneViewBox({ width: 760, height: 340, focusX: 0, focusY: 0, zoom: 1 });
    assert.equal(def.str, '-380 -170 760 340');

    const zoomed = computeSceneViewBox({ width: 760, height: 340, focusX: 50, focusY: -20, zoom: 2 });
    const clamped = computeSceneViewBox({ width: 760, height: 340, focusX: 50, focusY: -20, zoom: 1.45 });
    assert.equal(zoomed.str, clamped.str);
  });

  it('builds rounded prism paths, isometric text matrices, and reconciles stable entity IDs', () => {
    const rf = buildRoundedPrismFaces({ x: 0, y: 0, z: 0, w: 2, d: 1.5, h: 0.4, r: 0.2, unit: 40 });
    for (const key of ['shadow', 'skirt', 'rightShade', 'top', 'bevel', 'crease', 'outline']) {
      assert.equal(typeof rf[key], 'string');
      assert.ok(rf[key].startsWith('M'), `${key} must be a valid SVG path`);
    }
    assert.ok(rf.top.includes('Q'), 'Rounded prism top must use smooth quadratic corners');

    const topMat = isoTopTextTransform(10, 20, 30, 0);
    assert.ok(topMat.startsWith('matrix('));
    const apronMat = isoFrontApronTransform(15, 25, 30);
    assert.ok(apronMat.startsWith('matrix('));

    const ref = { current: 0 };
    const initial = reconcileStableItems([], [10, 20, 30], ref, 'p');
    assert.equal(initial.length, 3);
    assert.deepEqual(initial.map((i) => i.value), [10, 20, 30]);

    // Queue dequeue keeps exact stable IDs on remaining items
    const afterDeq = reconcileStableItems(initial, [20, 30], ref, 'p');
    assert.equal(afterDeq[0].id, initial[1].id);
    assert.equal(afterDeq[1].id, initial[2].id);

    // Stack push keeps existing plate IDs and assigns a new one for top
    const afterPush = reconcileStableItems(afterDeq, [20, 30, 40], ref, 'p');
    assert.equal(afterPush[0].id, initial[1].id);
    assert.equal(afterPush[1].id, initial[2].id);
    assert.notEqual(afterPush[2].id, initial[0].id);
  });

  it('uses physical ceramic plates for Stack, stylized 3D humans for Queue, stable ID keys, and Light/Dark tokens', () => {
    const defsSrc = fs.readFileSync('src/components/viz3d/IsoDefs.jsx', 'utf8');
    const stageSrc = fs.readFileSync('src/components/viz3d/IsoStage.jsx', 'utf8');
    const rendererSrc = fs.readFileSync('src/components/viz3d/Scene3DRenderer.jsx', 'utf8');
    const stackSrc = fs.readFileSync('src/components/viz3d/scenes/StackScene3D.jsx', 'utf8');
    const queueSrc = fs.readFileSync('src/components/viz3d/scenes/QueueScene3D.jsx', 'utf8');
    const plateSrc = fs.readFileSync('src/components/viz3d/objects/CeramicPlate3D.jsx', 'utf8');
    const personSrc = fs.readFileSync('src/components/viz3d/objects/QueuePerson3D.jsx', 'utf8');
    const cssSrc = fs.readFileSync('src/styles/viz3d.css', 'utf8');
    const indexCss = fs.readFileSync('src/index.css', 'utf8');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));

    assert.equal(stageSrc.includes('useId()'), true);
    assert.equal(defsSrc.includes('${idPrefix}-grid-pat'), true);
    assert.equal(defsSrc.includes('${idPrefix}-shadow'), true);
    assert.equal(defsSrc.includes('${idPrefix}-plate-${k}-well'), true);
    assert.equal(defsSrc.includes('${idPrefix}-outfit-${k}'), true);
    assert.equal(stageSrc.includes('useReducedMotion()'), true);
    assert.equal(rendererSrc.includes('StackScene3D'), true);
    assert.equal(rendererSrc.includes('QueueScene3D'), true);
    assert.equal(rendererSrc.includes('SearchScene3D'), true);
    assert.equal(rendererSrc.includes('CpuScene3D'), true);

    assert.equal(stackSrc.includes('CeramicPlate3D'), true);
    assert.equal(stackSrc.includes('AnimatePresence'), true);
    assert.equal(stackSrc.includes('key={id}'), true);
    assert.equal(stackSrc.includes('s3d-${idx}'), false);
    assert.equal(stackSrc.includes('settledPeekKey'), true);
    assert.equal(stackSrc.includes('setTimeout'), true);

    assert.equal(queueSrc.includes('QueuePerson3D'), true);
    assert.equal(queueSrc.includes('AnimatePresence'), true);
    assert.equal(queueSrc.includes('key={id}'), true);
    assert.equal(queueSrc.includes('q3d-${idx}'), false);
    assert.equal(queueSrc.includes('IsoStanchionRope'), true);

    assert.equal(plateSrc.includes('v3d-plate-stamp-text'), true);
    assert.equal(personSrc.includes('v3d-person-value'), true);

    assert.equal(indexCss.includes('./styles/viz3d.css'), true);
    assert.equal(cssSrc.includes("[data-theme='dark']"), true);
    assert.equal(cssSrc.includes('prefers-reduced-motion'), true);
    assert.equal(/coddy/i.test(cssSrc), false);
    assert.equal(/#0077ff/i.test(cssSrc), false);

    // Zero heavy WebGL/Three.js packages added
    const deps = Object.keys(pkg.dependencies || {});
    assert.equal(deps.some((d) => /three|babylon|pixi/i.test(d)), false);
  });
});
