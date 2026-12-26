import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clampPlaybackSpeed,
  formatPlaybackSpeed,
  getPlaybackTickConfig,
  MAX_PLAYBACK_SPEED,
  MIN_PLAYBACK_SPEED,
  sliderPercentToSpeed,
  speedToSliderPercent,
} from '../src/hooks/useTimeline.js';

describe('playback speed math & turbo batching', () => {
  it('clamps and formats playback speed safely', () => {
    assert.equal(clampPlaybackSpeed(0.01), MIN_PLAYBACK_SPEED);
    assert.equal(clampPlaybackSpeed(99999), MAX_PLAYBACK_SPEED);
    assert.equal(clampPlaybackSpeed('not-a-number'), 1);
    assert.equal(clampPlaybackSpeed(3.456), 3.46);
    assert.equal(formatPlaybackSpeed(1), '1×');
    assert.equal(formatPlaybackSpeed(0.25), '0.25×');
    assert.equal(formatPlaybackSpeed(500), '500×');
  });

  it('maps logarithmic slider percentages round-trip within tolerance', () => {
    assert.equal(sliderPercentToSpeed(0), MIN_PLAYBACK_SPEED);
    assert.equal(sliderPercentToSpeed(100), MAX_PLAYBACK_SPEED);
    for (const target of [0.25, 1, 2, 10, 100, 500]) {
      const pct = speedToSliderPercent(target);
      const back = sliderPercentToSpeed(pct);
      assert.ok(Math.abs(back - target) / target <= 0.15, `target=${target} got=${back}`);
    }
  });

  it('switches cleanly from single-step pacing to turbo batching above ~26x', () => {
    const slow = getPlaybackTickConfig(1);
    assert.equal(slow.stepStride, 1);
    assert.equal(slow.delayMs, 850);

    const fast = getPlaybackTickConfig(16);
    assert.equal(fast.stepStride, 1);
    assert.ok(fast.delayMs >= 32);

    const turbo100 = getPlaybackTickConfig(100);
    assert.equal(turbo100.delayMs, 32);
    assert.ok(turbo100.stepStride > 1);

    const turbo500 = getPlaybackTickConfig(500);
    assert.equal(turbo500.delayMs, 32);
    assert.ok(turbo500.stepStride > turbo100.stepStride);
  });
});
