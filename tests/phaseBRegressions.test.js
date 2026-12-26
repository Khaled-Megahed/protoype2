import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, describe, it } from 'node:test';
import {
  handleCreateSubmission,
  handleListSubmissions,
  resetArenaSubmissionsForTests,
} from '../server/arena/arenaBffCore.js';
import { ARENA_PUBLIC_CATALOG } from '../server/arena/problems/publicCatalog.js';
import { AssessmentStore } from '../server/assessments/assessmentBffCore.js';
import { handleAuthSession } from '../server/auth/authBffCore.js';
import { handleGetCertificatesOverview } from '../server/certificates/certificateBffCore.js';
import { CertificateStore } from '../server/certificates/certificateStore.js';
import {
  handleGetProfileSummary,
  handleUpdateProfile,
} from '../server/profile/profileBffCore.js';
import {
  handleGetRankingProfile,
  handleGetRankingSummary,
} from '../server/ranking/rankingBffCore.js';
import { RankingStore } from '../server/ranking/rankingStore.js';
import { computeAchievements } from '../server/ranking/scoringEngine.js';
import {
  OFFICIAL_TRACKS,
  STANDALONE_LABS,
  getOfficialTracksWithProgress,
  getStandaloneLabStatus,
} from '../src/data/officialTracks.js';
import {
  ARENA_ACHIEVEMENT_COUNT,
  TOTAL_ACHIEVEMENT_COUNT,
  evaluateArenaAchievements,
  evaluatePlatformAchievements,
  summarizeAchievements,
} from '../src/profile/achievementCatalog.js';
import { buildCanonicalProfile } from '../src/profile/profileAggregator.js';
import { buildAppSearch, parseAppLocation } from '../src/utils/urlRouter.js';

function reqWith(method, headers = {}) {
  return {
    method,
    headers: {
      host: 'localhost:5173',
      origin: 'http://localhost:5173',
      'content-type': 'application/json',
      ...headers,
    },
  };
}

function makeTracksSummary(overrides = {}) {
  return {
    dsIntro: { completed: 0, total: 6, pct: 0 },
    stack: { completed: 0, total: 15, pct: 0 },
    queue: { completed: 0, total: 15, pct: 0 },
    algoIntro: { completed: 0, total: 6, pct: 0 },
    linearSearch: { completed: 0, total: 8, pct: 0 },
    binarySearch: { completed: 0, total: 12, pct: 0 },
    totalCompleted: 0,
    totalLessons: 62,
    ...overrides,
  };
}

describe('Phase B Regressions: UX-03, UX-04, UX-05 & UX-15', () => {
  beforeEach(() => {
    resetArenaSubmissionsForTests();
  });

  it('7.1 propagates one canonical learner identity across session, profile, ranking, and certificates with safe fallback', async () => {
    const rankingStore = new RankingStore({ persist: false });
    const assessmentStore = new AssessmentStore({ persist: false });
    const certStore = new CertificateStore({ persist: false });
    const devBff = {
      authEnabled: false,
      isProd: false,
      authMode: 'development',
      rankingStore,
    };
    const deps = {
      bff: devBff,
      rankingStore,
      assessmentStore,
      certificateStore: certStore,
      catalog: ARENA_PUBLIC_CATALOG,
    };

    // Fallback before any customization
    const initSession = await handleAuthSession(reqWith('GET'), devBff);
    assert.equal(initSession.body.user.id, 'simular-development-user');
    assert.equal(initSession.body.user.displayName, 'Development User');

    // Update displayName & avatar once via Profile Settings API
    const updated = await handleUpdateProfile(
      reqWith('POST'),
      JSON.stringify({ displayName: 'Nadia Scholar', avatarId: 'binary-tree', bio: 'CS Learner' }),
      deps
    );
    assert.equal(updated.status, 200);

    // Must propagate everywhere without overwriting custom displayName with 'Development User'
    const sessionAfter = await handleAuthSession(reqWith('GET'), devBff);
    const profileAfter = await handleGetProfileSummary(reqWith('GET'), deps);
    const rankingAfter = await handleGetRankingSummary(reqWith('GET'), {}, deps);
    const rankingProfAfter = await handleGetRankingProfile(reqWith('GET'), {}, deps);
    const certsAfter = await handleGetCertificatesOverview(reqWith('GET'), deps);

    for (const val of [
      sessionAfter.body.user.displayName,
      profileAfter.body.principal.displayName,
      profileAfter.body.profile.displayName,
      rankingAfter.body.principal.displayName,
      rankingProfAfter.body.profile.displayName,
      certsAfter.body.learnerDisplayName,
      certsAfter.body.certificateDisplayName,
    ]) {
      assert.equal(val, 'Nadia Scholar');
    }
    assert.equal(sessionAfter.body.user.avatarId, 'binary-tree');
    assert.equal(rankingAfter.body.principal.avatarId, 'binary-tree');
    assert.equal(rankingProfAfter.body.profile.avatarId, 'binary-tree');
    assert.equal(rankingProfAfter.body.profile.hasCustomCertificateName, false);
    assert.equal(sessionAfter.body.user.id, 'simular-development-user');

    // Foreign user preferences remain strictly isolated
    const otherEffective = rankingStore.resolveEffectiveProfile('another-user-id', 'Other User');
    assert.equal(otherEffective.displayName, 'Other User');
    assert.equal(otherEffective.avatarId, 'simo-owl');
  });

  it('7.2 keeps Arena solved counts, attempted status, and catalog denominator consistent across restart and duplicate ACs', async () => {
    const rankingStore = new RankingStore({ persist: false });
    const assessmentStore = new AssessmentStore({ persist: false });
    const certStore = new CertificateStore({ persist: false });
    const devBff = {
      authEnabled: false,
      isProd: false,
      authMode: 'development',
      rankingStore,
    };
    const deps = {
      bff: devBff,
      rankingStore,
      assessmentStore,
      certificateStore: certStore,
      catalog: ARENA_PUBLIC_CATALOG,
    };
    const p1 = ARENA_PUBLIC_CATALOG.find((p) => p.slug === 'balanced-brackets');
    const p2 = ARENA_PUBLIC_CATALOG.find((p) => p.slug === 'linear-search-first');

    // Unsuccessful attempt marks attempted, NOT solved
    rankingStore.recordSubmissionOutcome({
      ownerId: 'simular-development-user',
      principalType: 'development',
      displayName: 'Development User',
      submission: { id: 'sub-wa', verdict: 'WA', productionIsolated: false, evidenceTier: 'development_unverified' },
      problem: p2,
    });
    const afterWa = await handleListSubmissions(reqWith('GET'), {}, deps);
    assert.equal(afterWa.body.stats.solvedCount, 0);
    assert.equal(afterWa.body.stats.attemptedCount, 1);
    assert.equal(afterWa.body.stats.statusBySlug[p2.slug], 'attempted');
    assert.equal(afterWa.body.stats.totalEligible, ARENA_PUBLIC_CATALOG.length);

    // Accepted submission + duplicate AC must count as 1 unique solved problem
    rankingStore.recordSubmissionOutcome({
      ownerId: 'simular-development-user',
      principalType: 'development',
      displayName: 'Development User',
      submission: { id: 'sub-ac-1', verdict: 'AC', productionIsolated: false, evidenceTier: 'development_unverified' },
      problem: p1,
    });
    rankingStore.recordSubmissionOutcome({
      ownerId: 'simular-development-user',
      principalType: 'development',
      displayName: 'Development User',
      submission: { id: 'sub-ac-2', verdict: 'AC', productionIsolated: false, evidenceTier: 'development_unverified' },
      problem: p1,
    });

    // Simulate dev-server restart clearing in-memory submission ledger
    resetArenaSubmissionsForTests();

    const arenaList = await handleListSubmissions(reqWith('GET'), {}, deps);
    const rankingSum = await handleGetRankingSummary(reqWith('GET'), {}, deps);
    const profileSum = await handleGetProfileSummary(reqWith('GET'), deps);
    const profileModel = buildCanonicalProfile({
      auth: { user: { id: 'simular-development-user', displayName: 'Development User' }, isDevelopmentIdentity: true, authEnabled: false },
      tracksSummary: makeTracksSummary(),
      serverSummary: profileSum.body,
    });

    assert.equal(arenaList.body.submissions.length, 0, 'in-memory ledger reset simulates restart');
    assert.equal(arenaList.body.stats.solvedCount, 1);
    assert.equal(arenaList.body.stats.statusBySlug[p1.slug], 'solved');
    assert.equal(rankingSum.body.arenaStats.solvedCount, 1);
    assert.equal(profileSum.body.arena.stats.solvedCount, 1);
    assert.equal(profileModel.arena.acceptedChallenges, 1);
    assert.equal(profileModel.arena.totalEligible, ARENA_PUBLIC_CATALOG.length);

    // Foreign user remains at 0 solved
    const otherStats = rankingStore.getArenaProgressSummary('foreign-user-xyz', { isProd: false, catalog: ARENA_PUBLIC_CATALOG });
    assert.equal(otherStats.solvedCount, 0);
    assert.equal(otherStats.attemptedCount, 0);

    // Ensure submit response includes authoritative stats field
    const queuedSub = await handleCreateSubmission(
      reqWith('POST'),
      JSON.stringify({ slug: p1.slug, sourceCode: 'def solve(x): return True' }),
      { ...deps, skipJudge: true }
    );
    assert.equal(queuedSub.status, 202);
    assert.equal(queuedSub.body.stats.solvedCount, 1);
  });

  it('7.3 represents CPU Scheduling honestly as a standalone lab excluded from the 6 official tracks (62 lessons)', () => {
    assert.equal(OFFICIAL_TRACKS.length, 6);
    assert.equal(OFFICIAL_TRACKS.some((t) => t.id === 'cpu-scheduling'), false);
    assert.equal(STANDALONE_LABS[0].id, 'cpu-scheduling');

    const official = getOfficialTracksWithProgress(makeTracksSummary());
    assert.equal(official.length, 6);
    assert.equal(official.reduce((sum, t) => sum + t.total, 0), 62);

    const unvisited = getStandaloneLabStatus('cpu-scheduling', []);
    assert.equal(unvisited.visited, false);
    assert.equal(unvisited.completionPct, null);
    assert.equal(unvisited.countsTowardOfficialTotal, false);

    const visited = getStandaloneLabStatus('cpu-scheduling', ['cpu-scheduling']);
    assert.equal(visited.visited, true);
    assert.equal(visited.completionPct, null, 'Visiting CPU Scheduling must NEVER yield 100%');
    assert.equal(visited.countsTowardOfficialTotal, false);

    const profileModel = buildCanonicalProfile({
      auth: { user: { id: 'simular-development-user', displayName: 'Development User' }, isDevelopmentIdentity: true, authEnabled: false },
      tracksSummary: makeTracksSummary(),
      visitedStandalone: ['cpu-scheduling'],
    });
    assert.equal(profileModel.learning.tracks.length, 6);
    assert.equal(profileModel.learning.totalLessons, 62);
    assert.equal(profileModel.learning.standaloneLabs.length, 1);
    assert.equal(profileModel.learning.standaloneLabs[0].visited, true);
    assert.equal(profileModel.learning.standaloneLabs[0].completionPct, null);
  });

  it('7.4 uses one authoritative achievement catalog across Arena (6) and Platform Profile (13)', () => {
    const scoreSummary = {
      solvedCount: 1,
      cleanAcCount: 1,
      difficultyCounts: { Easy: 1, Medium: 0, Hard: 0 },
      topicsCovered: ['stack', 'strings'],
    };
    const tierResult = { tier: 'bronze' };

    const fromEngine = computeAchievements({ scoreSummary, tierResult });
    const fromCatalog = evaluateArenaAchievements({ scoreSummary, tierResult });
    assert.equal(fromEngine.length, ARENA_ACHIEVEMENT_COUNT);
    assert.deepEqual(
      fromEngine.map((a) => ({ id: a.id, unlocked: a.unlocked })),
      fromCatalog.map((a) => ({ id: a.id, unlocked: a.unlocked }))
    );

    const platform = evaluatePlatformAchievements({
      learning: { completedLessons: 2, tracksExplored: 1, tracks: [{ state: 'in-progress' }] },
      practice: { attempts: 0, masteredConceptsCount: 0 },
      arena: {
        acceptedChallenges: 1,
        cleanAcCount: 1,
        difficultyBreakdown: { Easy: 1, Medium: 0, Hard: 0 },
        topicCoverage: ['stack', 'strings'],
        rankTier: tierResult,
      },
      certificates: { officialCount: 0 },
      weeklyActiveDays: 1,
    });
    const summary = summarizeAchievements(platform);
    assert.equal(summary.total, TOTAL_ACHIEVEMENT_COUNT);
    assert.equal(summary.arenaTotal, ARENA_ACHIEVEMENT_COUNT);
    assert.equal(summary.arenaEarned, fromEngine.filter((a) => a.unlocked).length);
    assert.equal(summary.earned + summary.locked, summary.total);
    assert.deepEqual(
      platform.filter((a) => a.category === 'arena').map((a) => ({ id: a.id, unlocked: a.unlocked })),
      fromEngine.map((a) => ({ id: a.id, unlocked: a.unlocked }))
    );
  });

  it('7.5 round-trips Visual Lab and Python IDE routes and preserves 4 primary nav items with workspace active highlight', () => {
    assert.equal(parseAppLocation('?view=workspace&comp=queue&lang=en').view, 'workspace');
    assert.equal(parseAppLocation('?view=workspace&comp=queue&lang=en').comp, 'queue');
    assert.equal(parseAppLocation('?view=ide&lang=en').view, 'ide');
    assert.equal(buildAppSearch({ view: 'workspace', comp: 'queue', lang: 'en' }), '?view=workspace&comp=queue&lang=en');
    assert.equal(buildAppSearch({ view: 'ide', lang: 'en' }), '?view=ide&lang=en');

    const headerSrc = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');
    const wsSrc = fs.readFileSync('src/views/FreeWorkspaceView.jsx', 'utf8');
    const ideSrc = fs.readFileSync('src/views/ContainerIdeView.jsx', 'utf8');

    assert.equal(headerSrc.includes("item.id === 'workspace' && activeView === 'ide'"), true);
    assert.equal((headerSrc.match(/id: '(home|explore|arena|workspace)'/g) || []).length, 4);
    assert.equal(wsSrc.includes('<WorkspaceModeSwitcher mode="workspace"'), true);
    assert.equal(ideSrc.includes('<WorkspaceModeSwitcher mode="ide"'), true);
  });

  it('7.6 consolidates Settings to Profile Settings and enforces UX-15 footer copy/presence & logo tooltip', () => {
    const rankingPanelSrc = fs.readFileSync('src/components/arena/ArenaRankingPanel.jsx', 'utf8');
    const footerSrc = fs.readFileSync('src/components/AppFooter.jsx', 'utf8');
    const headerSrc = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');
    const appSrc = fs.readFileSync('src/App.jsx', 'utf8');
    const homeSrc = fs.readFileSync('src/views/StudentHomeView.jsx', 'utf8');
    const progressSrc = fs.readFileSync('src/views/ProgressView.jsx', 'utf8');

    // No duplicate identity-editing form in ArenaRankingPanel
    assert.equal(rankingPanelSrc.includes('handleSavePrefs'), false);
    assert.equal(rankingPanelSrc.includes('/api/ranking/preferences'), false);
    assert.equal(rankingPanelSrc.includes("onOpenProfileTab('settings')"), true);

    // Home & Progress no longer hardcode 'Development User' in copy (only fallback)
    assert.equal(homeSrc.includes('مرحباً بك في سيميولار • Development User'), false);
    assert.equal(progressSrc.includes('التخزين المحلي • Development User:'), false);
    assert.equal(progressSrc.includes('cpuVisited ? 100 : 0'), false);

    // UX-15: benefit-focused footer copy (no container/Pyodide jargon), clarified logo tooltip, hub-consistent footer visibility
    assert.equal(footerSrc.includes('Python runs locally in your browser.'), false);
    assert.equal(footerSrc.includes('يعمل Python محلياً في المتصفح.'), false);
    assert.equal(footerSrc.includes('Pyodide'), false);
    assert.equal(footerSrc.includes('حاويات'), false);
    assert.equal(footerSrc.includes('جرّب أفكارك، وشاهد نتائج تشغيل الكود، وتابع تقييم حلولك'), true);
    assert.equal(headerSrc.includes('الصفحة التعريفية'), true);
    assert.equal(appSrc.includes("activeView === 'home'"), true);
    assert.equal(appSrc.includes("activeView === 'progress'"), true);
    assert.equal(appSrc.includes("activeView === 'profile'"), true);
    assert.equal(appSrc.includes("activeView === 'arena' && !arenaProblemSlug"), true);
  });
});
