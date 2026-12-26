import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildAppSearch,
  buildDocumentTitle,
  isPublicRoute,
  normalizeSubjectId,
  normalizeWorkstationComp,
  parseAppLocation,
} from '../src/utils/urlRouter.js';

describe('urlRouter', () => {
  it('parses default and fallback preferences cleanly', () => {
    const def = parseAppLocation('', { fallbackLang: 'ar', fallbackTheme: 'dark' });
    assert.equal(def.view, 'landing');
    assert.equal(def.lang, 'ar');
    assert.equal(def.theme, 'dark');
    assert.equal(def.lesson, null);
    assert.equal(def.subject, null);
    assert.equal(def.hasExplicitLang, false);
    assert.equal(def.hasExplicitTheme, false);
  });

  it('handles legacy aliases and invalid parameters safely', () => {
    assert.equal(normalizeWorkstationComp('array'), 'binary-search');
    assert.equal(normalizeWorkstationComp('bubble-sort'), 'binary-search');
    assert.equal(normalizeWorkstationComp('nonexistent'), 'stack');

    const lab = parseAppLocation('?view=lab&lang=en&theme=dark');
    assert.equal(lab.view, 'explore');
    assert.equal(lab.lang, 'en');
    assert.equal(lab.theme, 'dark');
    assert.equal(lab.hasExplicitLang, true);
    assert.equal(lab.hasExplicitTheme, true);

    const bad = parseAppLocation('?view=hacked&lesson=unknown&subject=nope');
    assert.equal(bad.view, 'landing');
    assert.equal(bad.lesson, null);
    assert.equal(bad.subject, null);
  });

  it('round-trips deep links for subjects, lessons, sub-lessons, and workspace topics', () => {
    const cases = [
      { view: 'landing', lang: 'ar' },
      { view: 'home', lang: 'ar' },
      { view: 'explore', subject: 'data-structures', lang: 'ar' },
      { view: 'explore', lesson: 'stack', sub: 'stack-01', lang: 'ar' },
      { view: 'explore', lesson: 'queue', lang: 'en' },
      { view: 'workspace', comp: 'compare-search', lang: 'en' },
      { view: 'progress', lang: 'ar' },
      { view: 'design-system', lang: 'en' },
    ];

    for (const c of cases) {
      const search = buildAppSearch(c);
      const parsed = parseAppLocation(search);
      assert.equal(parsed.view, c.lesson ? 'explore' : c.view);
      assert.equal(parsed.lesson, c.lesson || null);
      assert.equal(parsed.sub, c.sub || null);
      assert.equal(parsed.subject, c.lesson ? null : c.subject || null);
      assert.equal(parsed.comp, c.view === 'workspace' ? c.comp : null);
      assert.equal(parsed.lang, c.lang);
    }
  });

  it('generates minimal canonical search strings', () => {
    assert.equal(buildAppSearch({ view: 'landing', lang: 'ar' }), '');
    assert.equal(buildAppSearch({ view: 'landing', lang: 'en' }), '?lang=en');
    assert.equal(buildAppSearch({ view: 'workspace', comp: 'bubble-sort', lang: 'ar' }), '?view=workspace&comp=binary-search');
    assert.equal(buildAppSearch({ view: 'explore', lesson: 'stack', sub: '01-intro', lang: 'ar' }), '?lesson=stack&sub=01-intro');
  });

  it('builds localized Arabic and English document titles', () => {
    assert.match(buildDocumentTitle({ view: 'landing', lang: 'ar' }), /سيميولار/);
    assert.equal(buildDocumentTitle({ view: 'landing', lang: 'en' }), 'SIMULAR | Interactive Computer Science Lab');
    assert.match(buildDocumentTitle({ lesson: 'stack', lang: 'ar' }), /المكدس/);
    assert.match(buildDocumentTitle({ lesson: 'stack', lang: 'en' }), /Stack \(LIFO\)/);
    assert.match(buildDocumentTitle({ view: 'workspace', comp: 'compare-search', lang: 'en' }), /Linear vs Binary/);
    assert.match(buildDocumentTitle({ view: 'explore', subject: 'algorithms', lang: 'ar' }), /الخوارزميات/);
    assert.match(buildDocumentTitle({ view: 'practice', lang: 'ar' }), /تدرّب واختبر نفسك/);
    assert.match(buildDocumentTitle({ view: 'practice', lang: 'en' }), /Practice & Exam/);
  });

  it('round-trips practice route parameters and sanitizes invalid values', () => {
    const search = buildAppSearch({
      view: 'practice',
      practice: {
        topic: 'binary-search-trace',
        mode: 'exam',
        diff: 'edge',
        count: 10,
        mistake: 'BS_OFF_BY_ONE_SINGLE',
        seed: 'SIM-42',
      },
      lang: 'en',
    });
    const parsed = parseAppLocation(search);
    assert.equal(parsed.view, 'practice');
    assert.deepEqual(parsed.practice, {
      topic: 'binary-search-trace',
      mode: 'exam',
      diff: 'edge',
      count: 10,
      mistake: 'BS_OFF_BY_ONE_SINGLE',
      seed: 'SIM-42',
    });
    assert.equal(parsed.lang, 'en');

    const sanitized = parseAppLocation('?view=practice&topic=hack&mode=nope&diff=wild&count=99&seed=bad!');
    assert.equal(sanitized.view, 'practice');
    assert.deepEqual(sanitized.practice, {
      topic: 'all',
      mode: 'guided',
      diff: 'exam',
      count: 5,
      mistake: null,
      seed: null,
    });
    assert.equal(buildAppSearch({ view: 'practice', practice: { topic: 'all', mode: 'guided', diff: 'exam', count: 5 }, lang: 'ar' }), '?view=practice');
  });

  it('classifies public vs protected routes accurately for Account-First gating', () => {
    assert.equal(isPublicRoute({ view: 'landing' }), true);
    assert.equal(isPublicRoute({ view: 'auth' }), true);
    assert.equal(isPublicRoute({ view: 'verify' }), true);
    assert.equal(isPublicRoute({ view: 'arena' }), true);
    assert.equal(isPublicRoute({ view: 'home' }), false);
    assert.equal(isPublicRoute({ view: 'explore' }), false);
    assert.equal(isPublicRoute({ view: 'explore', lesson: 'stack' }), false);
    assert.equal(isPublicRoute({ view: 'workspace' }), false);
    assert.equal(isPublicRoute({ view: 'ide' }), false);
    assert.equal(isPublicRoute({ view: 'practice' }), false);
    assert.equal(isPublicRoute({ view: 'progress' }), false);
  });

  it('round-trips auth, ide, arena, and verify routes', () => {
    const arenaSearch = buildAppSearch({ view: 'arena', problem: 'balanced-brackets', lang: 'en' });
    const parsedArena = parseAppLocation(arenaSearch);
    assert.equal(parsedArena.view, 'arena');
    assert.equal(parsedArena.problem, 'balanced-brackets');
    assert.equal(parsedArena.lang, 'en');

    const authSearch = buildAppSearch({ view: 'auth', authMode: 'register', next: 'ide', lang: 'ar' });
    const parsedAuth = parseAppLocation(authSearch);
    assert.equal(parsedAuth.view, 'auth');
    assert.equal(parsedAuth.authMode, 'register');
    assert.equal(parsedAuth.next, 'ide');

    assert.match(buildDocumentTitle({ view: 'ide', lang: 'ar' }), /محرر بايثون/);
    assert.match(buildDocumentTitle({ view: 'arena', lang: 'en' }), /Arena Challenges/);
    assert.equal(
      buildDocumentTitle({ view: 'arena', problem: 'balanced-brackets', lang: 'en' }),
      'balanced-brackets — Arena Challenges | SIMULAR'
    );
    assert.equal(
      buildDocumentTitle({ view: 'arena', problem: 'balanced-brackets', lang: 'ar' }),
      'balanced-brackets — ساحة التحديات | سيميولار — SIMULAR'
    );
    assert.equal(parseAppLocation('?view=arena&problem=bad!slug').problem, null);
    assert.equal(parseAppLocation('?view=arena').problem, null);

    // Clean pathname routes for Ranking, Certificates, and Public Verify
    const rGlobal = parseAppLocation('', {}, '/arena/ranking/global');
    assert.equal(rGlobal.view, 'arena');
    assert.equal(rGlobal.arenaTab, 'ranking');
    assert.equal(rGlobal.rankingScope, 'global');

    const rWeekly = parseAppLocation('', {}, '/arena/ranking/weekly');
    assert.equal(rWeekly.rankingScope, 'weekly');

    const rTopic = parseAppLocation('', {}, '/arena/ranking/topic/binary-search');
    assert.equal(rTopic.rankingScope, 'topic');
    assert.equal(rTopic.rankingTopic, 'binary-search');

    const rTopicRoot = parseAppLocation('', {}, '/arena/ranking/topic');
    assert.equal(rTopicRoot.view, 'arena');
    assert.equal(rTopicRoot.arenaTab, 'ranking');
    assert.equal(rTopicRoot.rankingScope, 'topic');
    assert.equal(rTopicRoot.rankingTopic, 'all');

    const rTopicSlash = parseAppLocation('', {}, '/arena/ranking/topic/');
    assert.equal(rTopicSlash.view, 'arena');
    assert.equal(rTopicSlash.arenaTab, 'ranking');
    assert.equal(rTopicSlash.rankingScope, 'topic');
    assert.equal(rTopicSlash.rankingTopic, 'all');

    const rTopicMalformed = parseAppLocation('', {}, '/arena/ranking/topic/%E0%A4%A');
    assert.equal(rTopicMalformed.view, 'arena');
    assert.equal(rTopicMalformed.arenaTab, 'ranking');
    assert.equal(rTopicMalformed.rankingScope, 'topic');
    assert.equal(rTopicMalformed.rankingTopic, 'all');

    const topicSearch = buildAppSearch({
      view: 'arena',
      arenaTab: 'ranking',
      rankingScope: 'topic',
      rankingTopic: 'all',
      lang: 'ar',
    });
    assert.equal(topicSearch, '?view=arena&tab=ranking&scope=topic');
    assert.equal(parseAppLocation(topicSearch).rankingScope, 'topic');
    assert.equal(parseAppLocation(topicSearch).rankingTopic, 'all');

    // Explore Architecture canonical ID + legacy alias normalization
    assert.equal(normalizeSubjectId('computer-architecture'), 'computer-architecture');
    assert.equal(normalizeSubjectId('architecture'), 'computer-architecture');
    assert.equal(normalizeSubjectId('unknown-subject'), null);

    const archCanon = parseAppLocation('?view=explore&subject=computer-architecture');
    assert.equal(archCanon.view, 'explore');
    assert.equal(archCanon.subject, 'computer-architecture');
    assert.equal(buildAppSearch(archCanon), '?view=explore&subject=computer-architecture');

    const archLegacy = parseAppLocation('?view=explore&subject=architecture');
    assert.equal(archLegacy.view, 'explore');
    assert.equal(archLegacy.subject, 'computer-architecture');
    assert.equal(buildAppSearch(archLegacy), '?view=explore&subject=computer-architecture');

    assert.match(buildDocumentTitle({ view: 'explore', subject: 'computer-architecture', lang: 'ar' }), /المنطق الرقمي/);
    assert.match(buildDocumentTitle({ view: 'explore', subject: 'architecture', lang: 'en' }), /Digital Logic & Architecture/);

    const rCerts = parseAppLocation('', {}, '/certificates');
    assert.equal(rCerts.view, 'progress');
    assert.equal(rCerts.progressTab, 'certificates');

    const rVerify = parseAppLocation('', {}, '/verify/SIM-CERT-abc12345');
    assert.equal(rVerify.view, 'verify');
    assert.equal(rVerify.certId, 'SIM-CERT-abc12345');

    // Clean pathname routes for Learner Profile
    for (const tab of ['overview', 'achievements', 'certificates', 'activity', 'settings']) {
      const rp = parseAppLocation('', {}, `/profile/${tab}`);
      assert.equal(rp.view, 'profile');
      assert.equal(rp.profileTab, tab);
    }
    const rpRoot = parseAppLocation('', {}, '/profile');
    assert.equal(rpRoot.view, 'profile');
    assert.equal(rpRoot.profileTab, 'overview');
    const rpSettingsQuery = parseAppLocation('?tab=settings', {}, '/profile');
    assert.equal(rpSettingsQuery.view, 'profile');
    assert.equal(rpSettingsQuery.profileTab, 'settings');
    const rpCertsQuery = parseAppLocation('?tab=certificates', {}, '/profile');
    assert.equal(rpCertsQuery.view, 'profile');
    assert.equal(rpCertsQuery.profileTab, 'certificates');
    const rpUnknownQuery = parseAppLocation('?tab=unknown', {}, '/profile');
    assert.equal(rpUnknownQuery.view, 'profile');
    assert.equal(rpUnknownQuery.profileTab, 'overview');
    assert.equal(isPublicRoute({ view: 'profile' }), false);
    assert.match(buildDocumentTitle({ view: 'profile', lang: 'ar' }), /ملفي الشخصي/);
    assert.match(buildDocumentTitle({ view: 'profile', lang: 'en' }), /Learner Profile/);

    // Direct pathname routes for Auth
    const authRoot = parseAppLocation('', {}, '/auth');
    assert.equal(authRoot.view, 'auth');
    assert.equal(authRoot.authMode, 'login');
    const authLogin = parseAppLocation('', {}, '/auth/login');
    assert.equal(authLogin.view, 'auth');
    assert.equal(authLogin.authMode, 'login');
    const authReg = parseAppLocation('', {}, '/auth/register');
    assert.equal(authReg.view, 'auth');
    assert.equal(authReg.authMode, 'register');
    assert.equal(buildAppSearch(authReg), '?view=auth&auth=register');
    const authRec = parseAppLocation('', {}, '/auth/recover');
    assert.equal(authRec.view, 'auth');
    assert.equal(authRec.authMode, 'recover');
    const authQueryOverride = parseAppLocation('?auth=register&next=ide&lang=en', {}, '/auth');
    assert.equal(authQueryOverride.view, 'auth');
    assert.equal(authQueryOverride.authMode, 'register');
    assert.equal(authQueryOverride.next, 'ide');
    assert.equal(authQueryOverride.lang, 'en');
    const authUnknown = parseAppLocation('', {}, '/auth/unknown');
    assert.equal(authUnknown.view, 'landing');
  });
});
