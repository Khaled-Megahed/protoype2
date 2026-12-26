import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  ARENA_TOPICS,
  getArenaLessonLabel,
  getArenaTopicLabel,
} from '../src/components/arena/arenaTopics.js';

describe('Arena UX De-Clutter & Hierarchy Regressions', () => {
  it('localizes Arena topics and prerequisite lessons cleanly in AR and EN', () => {
    assert.ok(ARENA_TOPICS.length >= 6);
    assert.equal(getArenaTopicLabel('stack', true), 'المكدس');
    assert.equal(getArenaTopicLabel('strings', true), 'سلاسل نصية');
    assert.equal(getArenaTopicLabel('simulation', false), 'Simulation');
    assert.equal(getArenaLessonLabel('stack', true), 'درس المكدس');
    assert.equal(getArenaLessonLabel('queue', false), 'Queue Lesson');
  });

  it('streamlines ArenaView with unified top bar, compact next-challenge strip, 4-column table, and topic rail', () => {
    const arena = fs.readFileSync('src/views/ArenaView.jsx', 'utf8');
    assert.match(arena, /arena-top-bar/);
    assert.match(arena, /arena-nav-tabs/);
    assert.match(arena, /arena-next-strip/);
    assert.match(arena, /arena-filter-bar/);
    assert.match(arena, /arena-topic-rail-list/);
    assert.equal(arena.includes('ref-rail-link'), true);
    // Removed duplicate leaderboard/profile nav cards from the Catalog rail
    assert.equal(arena.includes('التصنيف والمتصدرون'), false);
    assert.equal(arena.includes('ملفي في الساحة'), false);
    // Zero third-party leaks
    assert.equal(/coddy|#0077ff/i.test(arena), false);
  });

  it('eliminates double tab stacks and skeleton noise in ArenaRankingPanel', () => {
    const ranking = fs.readFileSync('src/components/arena/ArenaRankingPanel.jsx', 'utf8');
    assert.match(ranking, /arena-board-header/);
    assert.match(ranking, /arena-scope-tabs/);
    assert.match(ranking, /arena-board-empty/);
    assert.equal(ranking.includes('ref-skeleton-row'), false, 'Giant skeleton rows should be removed');
    // Pinned learner row must render before the empty-state notice
    assert.ok(
      ranking.indexOf('ref-pinned-user-row') < ranking.indexOf('arena-board-empty'),
      'Pinned learner row should appear above empty-state message'
    );
    // Scoring policy explainer consolidated into collapsible DisclosureAccordion
    assert.match(ranking, /DisclosureAccordion[\s\S]*كيف تُحسب نقاط التحدي؟/);
    assert.equal(ranking.includes('getArenaTopicLabel'), true);
    assert.equal(/coddy|#0077ff/i.test(ranking), false);
  });

  it('unifies ArenaProblemWorkspace top bar, hides internal enums, and auto-switches narrow panes to results', () => {
    const ws = fs.readFileSync('src/components/arena/ArenaProblemWorkspace.jsx', 'utf8');
    assert.match(ws, /arena-ws-topbar/);
    assert.match(ws, /arena-example-card/);
    assert.match(ws, /getArenaLessonLabel/);
    assert.match(ws, /getArenaTopicLabel/);
    assert.equal(ws.includes('problem.license?.sourceType'), false, 'Raw sourceType enum must not clutter top bar');
    assert.equal(ws.includes("if (isCompactWorkspace()) setMobilePane('results')"), true);
    assert.equal(/coddy|#0077ff/i.test(ws), false);
  });

  it('adds scoped Arena UX CSS rules across responsive breakpoints using logical properties', () => {
    const css = fs.readFileSync('src/styles/reference-layout.css', 'utf8');
    for (const cls of [
      '.arena-top-bar',
      '.arena-nav-tabs',
      '.arena-next-strip',
      '.arena-filter-bar',
      '.arena-topic-rail-list',
      '.arena-scope-tabs',
      '.arena-ws-topbar',
      '.arena-example-card',
    ]) {
      assert.equal(css.includes(cls), true, `Missing scoped CSS class: ${cls}`);
    }
    assert.equal(/coddy|#0077ff/i.test(css), false);
  });
});
