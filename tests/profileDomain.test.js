import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCanonicalProfile } from '../src/profile/profileAggregator.js';
import {
  getProfileStorageKey,
  loadLocalProfile,
  saveLocalProfilePatch,
  validateProfileCustomization,
} from '../src/profile/profileStorage.js';
import {
  handleGetProfileSummary,
  handleUpdateProfile,
} from '../server/profile/profileBffCore.js';
import { RankingStore } from '../server/ranking/rankingStore.js';
import { AssessmentStore } from '../server/assessments/assessmentBffCore.js';
import { CertificateStore } from '../server/certificates/certificateStore.js';
import { ARENA_PUBLIC_CATALOG } from '../server/arena/problems/publicCatalog.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function reqWith(method, headers = {}) {
  return {
    method,
    headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'application/json', ...headers },
  };
}

describe('Learner Profile Domain, Multi-Tab Storage & Server Profile API', () => {
  it('validates customization fields, prevents identity mutation, recovers from corruption, and merges multi-tab edits safely', () => {
    const store = createMemoryStorage();
    const pid = 'simular-development-user';

    // Corrupted JSON recovers cleanly
    store.setItem(getProfileStorageKey(pid), '{broken-json');
    const recovered = loadLocalProfile(pid, { storage: store });
    assert.equal(recovered.principalId, pid);
    assert.equal(recovered.avatarId, 'simo-owl');

    // Invalid / oversized fields rejected
    assert.equal(validateProfileCustomization({ displayName: 'A' }).ok, false);
    assert.equal(validateProfileCustomization({ displayName: 'X'.repeat(61) }).ok, false);
    assert.equal(validateProfileCustomization({ avatarId: 'unknown-avatar' }).ok, false);
    assert.equal(validateProfileCustomization({ bio: 'B'.repeat(221) }).ok, false);

    // Tab B saves displayName at t=2000
    const r1 = saveLocalProfilePatch(
      pid,
      { displayName: 'Omar Student', avatarId: 'nile-compass', principalId: 'evil-id' },
      { storage: store, nowMs: 2000 }
    );
    assert.equal(r1.ok, true);
    assert.equal(r1.profile.principalId, pid, 'principalId must NEVER change');
    assert.equal(r1.profile.displayName, 'Omar Student');

    // Tab A writes bio at t=2500 without touching displayName -> preserves Tab B's displayName & avatar
    const r2 = saveLocalProfilePatch(pid, { bio: 'CS student at Mansoura' }, { storage: store, nowMs: 2500 });
    assert.equal(r2.ok, true);
    assert.equal(r2.profile.displayName, 'Omar Student');
    assert.equal(r2.profile.avatarId, 'nile-compass');
    assert.equal(r2.profile.bio, 'CS student at Mansoura');

    // Stale write from earlier timestamp (t=1500) must NOT overwrite newer displayName (t=2000)
    const stale = saveLocalProfilePatch(pid, { displayName: 'Stale Old Name' }, { storage: store, nowMs: 1500 });
    assert.equal(stale.ok, true);
    assert.equal(stale.profile.displayName, 'Omar Student');
  });

  it('aggregates accurate canonical profile data with honest empty states and real timestamps only', () => {
    const empty = buildCanonicalProfile({
      auth: { user: { id: 'simular-development-user', displayName: 'Development User', authProvider: 'development' }, isDevelopmentIdentity: true, authEnabled: false },
      localProfile: null,
      tracksSummary: {
        dsIntro: { completed: 0, total: 6, pct: 0 },
        stack: { completed: 0, total: 15, pct: 0 },
        queue: { completed: 0, total: 15, pct: 0 },
        algoIntro: { completed: 0, total: 6, pct: 0 },
        linearSearch: { completed: 0, total: 8, pct: 0 },
        binarySearch: { completed: 0, total: 12, pct: 0 },
        totalCompleted: 0,
        totalLessons: 62,
      },
      practiceSummary: { totalAnswered: 0, totalCorrect: 0, sessionsCount: 0, masteredConceptsCount: 0, totalConceptsCount: 6 },
      practiceHistory: { sessions: [] },
      serverSummary: null,
      nowMs: Date.parse('2026-12-25T12:00:00Z'),
    });

    assert.equal(empty.learning.totalLessons, 62);
    assert.equal(empty.learning.completedLessons, 0);
    assert.equal(empty.learning.tracks.length, 6);
    assert.equal(empty.practice.accuracy, null, '0 attempts must yield null accuracy, not fake 0%');
    assert.equal(empty.recentActivity.length, 0, 'No fabricated events allowed');
    assert.equal(empty.createdAt, null, 'Member-since must be null when no persisted timestamp exists');
    assert.equal(empty.achievements.filter((a) => a.unlocked).length, 0);

    // Populated profile with real timestamps
    const populated = buildCanonicalProfile({
      auth: { user: { id: 'simular-development-user', displayName: 'Development User', authProvider: 'development' }, isDevelopmentIdentity: true, authEnabled: false },
      localProfile: { displayName: 'Ahmed', avatarId: 'binary-tree', bio: 'Learning DS', createdAt: '2026-12-20T00:00:00Z' },
      tracksSummary: {
        dsIntro: { completed: 6, total: 6, pct: 100 },
        stack: { completed: 5, total: 15, pct: 33 },
        queue: { completed: 0, total: 15, pct: 0 },
        algoIntro: { completed: 0, total: 6, pct: 0 },
        linearSearch: { completed: 0, total: 8, pct: 0 },
        binarySearch: { completed: 0, total: 12, pct: 0 },
        totalCompleted: 11,
        totalLessons: 62,
      },
      practiceSummary: { totalAnswered: 10, totalCorrect: 8, sessionsCount: 2, masteredConceptsCount: 1, totalConceptsCount: 6 },
      practiceHistory: {
        sessions: [
          { sessionId: 'p1', correct: 4, total: 5, topic: 'stack', completedAt: '2026-12-24T10:00:00Z' },
          { sessionId: 'p2', correct: 4, total: 5, topic: 'queue', completedAt: '2026-12-25T10:00:00Z' },
        ],
      },
      serverSummary: {
        arena: {
          official: { solvedCount: 0, cleanAcCount: 0, arenaScore: 0, verifiedXp: 0, difficultyCounts: { Easy: 0, Medium: 0, Hard: 0 }, topicsCovered: [] },
          developmentPreview: { solvedCount: 1, cleanAcCount: 1, arenaScore: 10, difficultyCounts: { Easy: 1, Medium: 0, Hard: 0 }, topicsCovered: ['stack'] },
          recentSubmissions: [
            { id: 'sub1', problemSlug: 'balanced-brackets', verdict: 'AC', evidenceTier: 'development_unverified', createdAt: '2026-12-25T11:00:00Z' },
          ],
          catalogCeiling: { publishedCount: 12, easyCount: 7, mediumCount: 5, hardCount: 0, totalCeiling: 182 },
        },
        certificates: { earned: [], officialCount: 0, previewCount: 0, availableCompleteCount: 2, assessmentHistory: [] },
      },
      nowMs: Date.parse('2026-12-25T12:00:00Z'),
    });

    assert.equal(populated.learning.completedLessons, 11);
    assert.equal(populated.learning.tracksExplored, 2);
    assert.equal(populated.practice.accuracy, 80);
    assert.equal(populated.arena.evidenceMode, 'development_unverified');
    assert.equal(populated.arena.verifiedXp, 0);
    assert.equal(populated.recentActivity.length, 3);
    assert.equal(populated.achievements.find((a) => a.id === 'first-lesson').unlocked, true);
    assert.equal(populated.achievements.find((a) => a.id === 'track-finisher').unlocked, true);
    assert.equal(populated.achievements.find((a) => a.id === 'practice-starter').unlocked, true);
    assert.equal(populated.achievements.find((a) => a.id === 'concept-master').unlocked, true);
    assert.equal(populated.achievements.find((a) => a.id === 'verified-credential').unlocked, false);
  });

  it('enforces server profile validation, rejects forbidden fields/impersonation, and persists customizations', async () => {
    const devBff = { authEnabled: false, isProd: false, authMode: 'development' };
    const rankingStore = new RankingStore({ persist: false });
    const assessmentStore = new AssessmentStore({ persist: false });
    const certStore = new CertificateStore({ persist: false });
    const deps = {
      bff: devBff,
      rankingStore,
      assessmentStore,
      certificateStore: certStore,
      catalog: ARENA_PUBLIC_CATALOG,
      getSubmissionsForOwner: () => [],
    };

    const badField = await handleUpdateProfile(reqWith('POST'), JSON.stringify({ principalId: 'hack', arenaScore: 999 }), deps);
    assert.equal(badField.status, 400);
    assert.equal(badField.body.error.code, 'PROFILE_FIELD_FORBIDDEN');

    const badAvatar = await handleUpdateProfile(reqWith('POST'), JSON.stringify({ avatarId: 'not-real' }), deps);
    assert.equal(badAvatar.status, 400);
    assert.equal(badAvatar.body.error.code, 'INVALID_AVATAR');

    const badBio = await handleUpdateProfile(reqWith('POST'), JSON.stringify({ bio: 'z'.repeat(250) }), deps);
    assert.equal(badBio.status, 400);
    assert.equal(badBio.body.error.code, 'INVALID_BIO');

    const spoof = await handleUpdateProfile(reqWith('POST'), JSON.stringify({ userId: 'other-user', displayName: 'Bob' }), deps);
    assert.equal(spoof.status, 403);

    const saved = await handleUpdateProfile(
      reqWith('POST'),
      JSON.stringify({ displayName: 'Salma Dev', avatarId: 'brass-node', bio: 'Algorithms & Systems' }),
      deps
    );
    assert.equal(saved.status, 200);
    assert.equal(saved.body.profile.principalId, 'simular-development-user');
    assert.equal(saved.body.profile.displayName, 'Salma Dev');
    assert.equal(saved.body.profile.avatarId, 'brass-node');
    assert.ok(saved.body.profile.createdAt);

    const summary = await handleGetProfileSummary(reqWith('GET'), deps);
    assert.equal(summary.status, 200);
    assert.equal(summary.body.profile.displayName, 'Salma Dev');
    assert.equal(summary.body.profile.bio, 'Algorithms & Systems');
    assert.equal('email' in summary.body.principal, false, 'Must not fabricate email for Development User');
  });
});
