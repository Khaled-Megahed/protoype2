import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ARENA_PUBLIC_CATALOG } from '../server/arena/problems/publicCatalog.js';
import {
  handleGetLeaderboard,
  handleGetRankingSummary,
  handleUpdateRankingPreferences,
} from '../server/ranking/rankingBffCore.js';
import { RankingStore } from '../server/ranking/rankingStore.js';
import {
  computeCatalogCeiling,
  computeWeightedArenaScore,
  evaluateRankTier,
  resolveAlphaMultiplier,
} from '../server/ranking/scoringEngine.js';

function reqWith(method, headers = {}) {
  return {
    method,
    headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'application/json', ...headers },
  };
}

describe('Weighted Arena Score (WAS), Rank Tiers & Leaderboard Security', () => {
  it('computes exact v3.1 catalog ceiling for 12 published problems (7 Easy, 5 Medium, 0 Hard = 182)', () => {
    const ceil = computeCatalogCeiling(ARENA_PUBLIC_CATALOG);
    assert.equal(ceil.publishedCount, 12);
    assert.equal(ceil.easyCount, 7);
    assert.equal(ceil.mediumCount, 5);
    assert.equal(ceil.hardCount, 0);
    assert.equal(ceil.sEasy, 49.28);
    assert.equal(ceil.sMedium, 133.05);
    assert.equal(ceil.sHard, 0);
    assert.equal(ceil.totalCeiling, 182);
  });

  it('applies exact descending sort + decay gamma_d^(k-1) and alpha multipliers', () => {
    assert.equal(resolveAlphaMultiplier({}), 1.0);
    assert.equal(resolveAlphaMultiplier({ hintUsedBeforeAc: true }), 0.85);
    assert.equal(resolveAlphaMultiplier({ editorialUnlockedBeforeAc: true, hintUsedBeforeAc: true }), 0.0);

    // Easy: 1 clean (10) + 1 hinted (8.5) -> sorted [10, 8.5] => 10*1 + 8.5*0.88 = 17.48
    // Medium: 1 clean (30) + 1 editorial (0) -> sorted [30, 0] => 30
    // Hard: 1 clean (75) => 75
    const score = computeWeightedArenaScore([
      { id: '1', problemId: 'e1', difficulty: 'Easy', alpha: 0.85, topics: ['stack'], evidenceTier: 'tier3_verified', createdAt: '2026-01-01T00:00:00Z' },
      { id: '2', problemId: 'e2', difficulty: 'Easy', alpha: 1.0, topics: ['queue'], evidenceTier: 'tier3_verified', createdAt: '2026-01-02T00:00:00Z' },
      { id: '3', problemId: 'm1', difficulty: 'Medium', alpha: 0.0, topics: ['binary-search'], evidenceTier: 'tier3_verified', createdAt: '2026-01-03T00:00:00Z' },
      { id: '4', problemId: 'm2', difficulty: 'Medium', alpha: 1.0, topics: ['binary-search'], evidenceTier: 'tier3_verified', createdAt: '2026-01-04T00:00:00Z' },
      { id: '5', problemId: 'h1', difficulty: 'Hard', alpha: 1.0, topics: ['dp'], evidenceTier: 'tier3_verified', createdAt: '2026-01-05T00:00:00Z' },
    ]);
    assert.equal(score.subscores.Easy, 17.48);
    assert.equal(score.subscores.Medium, 30);
    assert.equal(score.subscores.Hard, 75);
    assert.equal(score.arenaScore, 122);
    assert.equal(score.cleanAcCount, 3);
    assert.equal(score.solvedCount, 5);
  });

  it('awards first AC once, ignores duplicate/concurrent ACs, ignores failures, and handles replay idempotently', async () => {
    const store = new RankingStore({ persist: false });
    const easyProb = ARENA_PUBLIC_CATALOG.find((p) => p.slug === 'balanced-brackets');
    const medProb = ARENA_PUBLIC_CATALOG.find((p) => p.slug === 'binary-search-first-occurrence');

    // Failed attempt does not award points
    const fail = store.recordSubmissionOutcome({
      ownerId: 'u1',
      principalType: 'account',
      displayName: 'User One',
      submission: { id: 's-fail', verdict: 'WA', productionIsolated: true, evidenceTier: 'tier3_verified' },
      problem: easyProb,
    });
    assert.equal(fail.awarded, false);

    // Concurrent AC calls award strictly once
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        Promise.resolve(
          store.recordSubmissionOutcome({
            ownerId: 'u1',
            principalType: 'account',
            displayName: 'User One',
            submission: { id: `s-ac-${i}`, verdict: 'AC', productionIsolated: true, evidenceTier: 'tier3_verified' },
            problem: easyProb,
          })
        )
      )
    );
    assert.equal(results.filter((r) => r.awarded).length, 1);

    // Duplicate replay is idempotent
    const firstEv = results.find((r) => r.awarded).event;
    const replay = store.replayScoreEvent(firstEv);
    assert.equal(replay.inserted, false);
    assert.equal(replay.duplicate, true);

    // Hint before AC gives 0.85x
    store.markHintUsedBeforeAc('u1', medProb.slug);
    const hintedAc = store.recordSubmissionOutcome({
      ownerId: 'u1',
      principalType: 'account',
      displayName: 'User One',
      submission: { id: 's-med', verdict: 'AC', productionIsolated: true, evidenceTier: 'tier3_verified' },
      problem: medProb,
    });
    assert.equal(hintedAc.event.alpha, 0.85);
    assert.equal(hintedAc.event.effectiveCredit, 25.5);

    // Editorial unlock before AC gives 0.00x
    const edProb = ARENA_PUBLIC_CATALOG.find((p) => p.slug === 'hot-potato-survivor');
    store.markEditorialUnlockedBeforeAc('u1', edProb.slug);
    const edAc = store.recordSubmissionOutcome({
      ownerId: 'u1',
      principalType: 'account',
      displayName: 'User One',
      submission: { id: 's-ed', verdict: 'AC', productionIsolated: true, evidenceTier: 'tier3_verified' },
      problem: edProb,
    });
    assert.equal(edAc.event.alpha, 0.0);
    assert.equal(edAc.event.effectiveCredit, 0);
  });

  it('enforces Bronze & Silver gates while keeping Gold, Platinum, and Diamond locked on current catalog', () => {
    const bronze = evaluateRankTier({
      cleanAcCount: 1,
      mediumCleanAcCount: 0,
      hardCleanAcCount: 0,
      distinctTopicsCount: 1,
      publishedCatalogSize: 12,
      catalogHardCount: 0,
    });
    assert.equal(bronze.tier, 'bronze');

    const silver = evaluateRankTier({
      cleanAcCount: 5,
      mediumCleanAcCount: 2,
      hardCleanAcCount: 0,
      distinctTopicsCount: 2,
      publishedCatalogSize: 12,
      catalogHardCount: 0,
    });
    assert.equal(silver.tier, 'silver');

    // Even with 12 clean ACs & 5 Medium ACs, Gold stays locked because catalogHardCount === 0
    const blockedGold = evaluateRankTier({
      cleanAcCount: 12,
      mediumCleanAcCount: 5,
      hardCleanAcCount: 0,
      distinctTopicsCount: 5,
      publishedCatalogSize: 12,
      catalogHardCount: 0,
      passedSkillExam: true,
    });
    assert.equal(blockedGold.tier, 'silver');
    assert.equal(blockedGold.tiers.find((t) => t.id === 'gold').locked, true);
    assert.equal(blockedGold.tiers.find((t) => t.id === 'platinum').locked, true);
    assert.equal(blockedGold.tiers.find((t) => t.id === 'diamond').reserved, true);
  });

  it('excludes development_unverified results from official scores/XP/leaderboards and blocks demo in production', async () => {
    const store = new RankingStore({ persist: false });
    const prob = ARENA_PUBLIC_CATALOG.find((p) => p.slug === 'balanced-brackets');

    store.recordSubmissionOutcome({
      ownerId: 'simular-development-user',
      principalType: 'development',
      displayName: 'Development User',
      submission: { id: 'dev-ac', verdict: 'AC', productionIsolated: false, evidenceTier: 'development_unverified' },
      problem: prob,
    });

    const devBff = { authEnabled: false, isProd: false, authMode: 'development' };
    const summary = await handleGetRankingSummary(reqWith('GET'), {}, { bff: devBff, rankingStore: store });
    assert.equal(summary.status, 200);
    assert.equal(summary.body.official.arenaScore, 0);
    assert.equal(summary.body.official.verifiedXp, 0);
    assert.equal(summary.body.developmentPreview.arenaScore, 10);

    // Official leaderboard excludes dev user
    const board = await handleGetLeaderboard(reqWith('GET'), { scope: 'global' }, { bff: devBff, rankingStore: store });
    assert.equal(board.body.entries.length, 0);
    assert.equal(board.body.demoEntries.length, 0);

    // Explicit dev demo preview is strictly isolated
    const withDemo = await handleGetLeaderboard(reqWith('GET'), { scope: 'global', previewDemo: '1' }, { bff: devBff, rankingStore: store });
    assert.equal(withDemo.body.entries.length, 0);
    assert.ok(withDemo.body.demoEntries.every((e) => e.isDemoData === true));

    // Production rejects demo preview unconditionally
    const prodBff = { authEnabled: true, isProd: true, authMode: 'supabase' };
    const prodDemo = await handleGetLeaderboard(reqWith('GET'), { scope: 'global', previewDemo: '1' }, { bff: prodBff, rankingStore: store });
    assert.equal(prodDemo.status, 403);
    assert.equal(prodDemo.body.error.code, 'DEMO_FORBIDDEN_IN_PRODUCTION');

    // Client cannot forge score totals
    const forged = await handleUpdateRankingPreferences(
      reqWith('POST'),
      JSON.stringify({ arenaScore: 999, tier: 'gold' }),
      { bff: devBff, rankingStore: store }
    );
    assert.equal(forged.status, 400);
    assert.equal(forged.body.error.code, 'CLIENT_SCORE_FORBIDDEN');
  });
});
