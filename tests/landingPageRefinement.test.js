import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, describe, it } from 'node:test';
import {
  resolveBrandLogoClickDestination,
  resolveBrandLogoDestination,
} from '../src/auth/brandDestination.js';
import { createDevelopmentAuthProvider } from '../src/auth/developmentAuthProvider.js';
import { createSupabaseAuthProvider } from '../src/auth/supabaseAuthProvider.js';
import { ALGO_INTRO_SUB_LESSONS } from '../src/data/algoIntroCurriculumData.js';
import { BS_SUB_LESSONS } from '../src/data/binarySearchCurriculumData.js';
import { SUBJECT_CATALOG } from '../src/data/catalogData.js';
import { DS_INTRO_SUB_LESSONS } from '../src/data/dsIntroCurriculumData.js';
import { LS_SUB_LESSONS } from '../src/data/linearSearchCurriculumData.js';
import { OFFICIAL_TRACKS, STANDALONE_LABS } from '../src/data/officialTracks.js';
import {
  fetchArenaCatalogStats,
  getOfficialCurriculumStats,
  getSubjectShowcaseMeta,
  resetArenaCatalogStatsCacheForTests,
} from '../src/data/platformStats.js';
import { QUEUE_SUB_LESSONS } from '../src/data/queueCurriculumData.js';
import { STACK_SUB_LESSONS } from '../src/data/stackCurriculumData.js';
import { TRACK_META } from '../src/utils/trackProgress.js';

const ACTUAL_LESSONS_BY_TRACK = {
  'ds-intro': DS_INTRO_SUB_LESSONS,
  stack: STACK_SUB_LESSONS,
  queue: QUEUE_SUB_LESSONS,
  'algo-intro': ALGO_INTRO_SUB_LESSONS,
  'linear-search': LS_SUB_LESSONS,
  'binary-search': BS_SUB_LESSONS,
};

describe('Landing Page Refinement & Auth-Aware Logo Navigation', () => {
  beforeEach(() => {
    resetArenaCatalogStatsCacheForTests();
  });

  it('derives official track and lesson totals directly from canonical sources and excludes standalone labs', () => {
    const stats = getOfficialCurriculumStats();
    assert.equal(stats.trackCount, OFFICIAL_TRACKS.length);

    let expectedTotal = 0;
    for (const track of OFFICIAL_TRACKS) {
      const actualLessons = ACTUAL_LESSONS_BY_TRACK[track.id];
      assert.ok(Array.isArray(actualLessons), `Missing real lesson array for ${track.id}`);
      assert.equal(
        TRACK_META[track.id].total,
        actualLessons.length,
        `TRACK_META[${track.id}].total drifted from real curriculum length`
      );
      assert.equal(stats.lessonCountByTrack[track.id], actualLessons.length);
      expectedTotal += actualLessons.length;
    }

    assert.equal(stats.totalLessons, expectedTotal);
    assert.equal(Object.prototype.hasOwnProperty.call(stats.lessonCountByTrack, 'cpu-scheduling'), false);
    assert.equal(stats.cpuLab?.id, 'cpu-scheduling');
    assert.equal(stats.standaloneLabCount, STANDALONE_LABS.length);

    // Showcase metadata keeps Operating Systems as standalone lab rather than official track/lessons
    const osSubject = SUBJECT_CATALOG.find((s) => s.id === 'operating-systems');
    const osMeta = getSubjectShowcaseMeta(osSubject, stats);
    assert.equal(osMeta.officialTrackCount, 0);
    assert.equal(osMeta.officialLessonCount, 0);
    assert.equal(osMeta.standaloneLabs.length, 1);

    // Dynamic reactivity when tracks or lesson counts change
    const modifiedStats = getOfficialCurriculumStats({
      tracks: [...OFFICIAL_TRACKS, { id: 'graphs', shortAr: 'الرسوم', shortEn: 'Graphs' }],
      trackMeta: {
        ...TRACK_META,
        stack: { ...TRACK_META.stack, total: TRACK_META.stack.total + 3 },
        graphs: { key: 'simular:graphs-progress:v1', total: 9 },
      },
    });
    assert.equal(modifiedStats.trackCount, OFFICIAL_TRACKS.length + 1);
    assert.equal(modifiedStats.totalLessons, expectedTotal + 12);
  });

  it('fetches authoritative Arena totalPublished (ignoring pagination) and never fabricates counts on error', async () => {
    const paginatedFetch = async (url) => {
      assert.equal(url, '/api/arena/problems');
      return {
        ok: true,
        async json() {
          return { problems: [{ slug: 'a' }, { slug: 'b' }], totalPublished: 19 };
        },
      };
    };
    const okRes = await fetchArenaCatalogStats({ fetchImpl: paginatedFetch, bypassCache: true });
    assert.deepEqual(okRes, { status: 'ready', totalPublished: 19 });

    const errorFetch = async () => ({ ok: false, status: 500, async json() { return {}; } });
    const errRes = await fetchArenaCatalogStats({ fetchImpl: errorFetch, bypassCache: true });
    assert.deepEqual(errRes, { status: 'error', totalPublished: null });

    const missingTotalFetch = async () => ({ ok: true, async json() { return { problems: [] }; } });
    const missingRes = await fetchArenaCatalogStats({ fetchImpl: missingTotalFetch, bypassCache: true });
    assert.deepEqual(missingRes, { status: 'error', totalPublished: null });

    const throwingFetch = async () => { throw new Error('network down'); };
    const throwRes = await fetchArenaCatalogStats({ fetchImpl: throwingFetch, bypassCache: true });
    assert.deepEqual(throwRes, { status: 'error', totalPublished: null });
  });

  it('keeps LandingView and AppFooter free of hardcoded statistics, no-login promises, and technical jargon', () => {
    const landing = fs.readFileSync('src/views/LandingView.jsx', 'utf8');
    const footer = fs.readFileSync('src/components/AppFooter.jsx', 'utf8');
    const css = fs.readFileSync('src/styles/landing-navbar.css', 'utf8');

    // No hardcoded curriculum or Arena counts
    for (const pattern of [
      /62\s+درساً/,
      /62\s+[Ii]nteractive/,
      /6\s+مسارات/,
      /6\s+[Oo]fficial/,
      /12\s+تحدي/,
      /12\s+مسألة/,
      /12\s+Arena/,
      /12-problem/,
      /12\s+original/,
      /15\s+درساً/,
      /15\s+Lessons/,
      /lessonsCount:\s*\d+/,
      /val:\s*'62'/,
      /val:\s*'12'/,
      /val:\s*'6'/,
    ]) {
      assert.equal(pattern.test(landing), false, `Found hardcoded stat matching ${pattern} in LandingView.jsx`);
    }

    // No misleading no-login promise or disliked technical copy
    for (const banned of [
      'بدون تسجيل دخول',
      'تجربة متوازنة بالعربية والإنجليزية',
      '320px',
      'Parchment & Deep Nile',
      'Obsidian & Brass',
      'Pyodide',
      'المصطلحات التقنية بالإنجليزية',
      'حاويات',
      'Container IDE',
    ]) {
      assert.equal(landing.includes(banned), false, `LandingView must not contain "${banned}"`);
      assert.equal(footer.includes(banned), false, `AppFooter must not contain "${banned}"`);
    }

    // New benefit-focused copy present
    assert.equal(landing.includes('تعلّم هياكل البيانات والخوارزميات بالتجربة، واستكشف مختبر جدولة المعالج التفاعلي.'), true);
    assert.equal(footer.includes('جرّب أفكارك، وشاهد نتائج تشغيل الكود، وتابع تقييم حلولك في تجربة تعليمية واحدة.'), true);

    // Marquee ticker is non-interactive & display-only; lesson showcase cards remain static
    assert.equal(landing.includes('lp-marquee-viewport'), true);
    assert.equal(landing.includes('lp-marquee-track'), true);
    assert.equal(landing.includes('lp-marquee-group--clone'), true);
    assert.equal(landing.includes('aria-hidden="true"'), true);
    assert.equal(landing.includes('<article key={subj.id} className="lp-subject-mini-card lp-showcase-static">'), true);
    assert.equal(landing.includes('افتح خارطة المسار'), false);
    assert.equal(landing.includes('افتح المختبر'), false);
    assert.equal(landing.includes('lp-devices-stage'), false);

    // Ensure CSS keeps marquee clipped & non-interactive and static showcases unclickable
    const topicStripBlock = css.match(/\.lp-topic-strip\s*\{[^}]*\}/)?.[0] || '';
    const topicPillBlock = css.match(/\.lp-topic-pill\s*\{[^}]*\}/)?.[0] || '';
    const subjectCardBlock = css.match(/\.lp-subject-mini-card\s*\{[^}]*\}/)?.[0] || '';
    assert.match(topicStripBlock, /overflow:\s*hidden/);
    assert.equal(topicStripBlock.includes('overflow-x: auto'), false);
    assert.match(topicPillBlock, /cursor:\s*default/);
    assert.equal(css.includes('.lp-topic-pill:hover'), false);
    assert.match(subjectCardBlock, /cursor:\s*default/);
    assert.equal(css.includes('.lp-subject-mini-card:hover'), false);
  });

  it('resolves auth-aware brand logo destinations accurately across hydration, real auth, and dev auth modes', async () => {
    // Still hydrating -> fail safe to landing
    assert.deepEqual(
      resolveBrandLogoDestination({ ready: false, authEnabled: true, isAuthenticated: false, session: null }),
      { ready: false, view: 'landing', isAuthenticatedSession: false }
    );

    // Real auth enabled & unauthenticated -> landing
    assert.deepEqual(
      resolveBrandLogoDestination({ ready: true, authEnabled: true, isAuthenticated: false, isDevelopmentIdentity: false, session: null }),
      { ready: true, view: 'landing', isAuthenticatedSession: false }
    );

    // Real auth enabled & authenticated real session -> home
    assert.deepEqual(
      resolveBrandLogoDestination({
        ready: true,
        authEnabled: true,
        isAuthenticated: true,
        isDevelopmentIdentity: false,
        session: { provider: 'supabase', isDevelopmentSession: false, userId: 'u-123' },
      }),
      { ready: true, view: 'home', isAuthenticatedSession: true }
    );

    // Real auth enabled must NEVER treat a development identity as authenticated
    assert.deepEqual(
      resolveBrandLogoDestination({
        ready: true,
        authEnabled: true,
        isAuthenticated: true,
        isDevelopmentIdentity: true,
        session: { provider: 'development', isDevelopmentSession: true, userId: 'simular-development-user' },
      }),
      { ready: true, view: 'landing', isAuthenticatedSession: false }
    );

    // Development auth enabled (`AUTH_ENABLED=false`) -> respects active dev session
    assert.deepEqual(
      resolveBrandLogoDestination({
        ready: true,
        authEnabled: false,
        isAuthenticated: true,
        isDevelopmentIdentity: true,
        session: { provider: 'development', isDevelopmentSession: true, userId: 'simular-development-user' },
      }),
      { ready: true, view: 'home', isAuthenticatedSession: true }
    );

    // Safe async click hydration when clicked before auth.ready becomes true
    const earlyGuest = await resolveBrandLogoClickDestination(
      { ready: false, authEnabled: true, isAuthenticated: false, session: null },
      async () => ({ ready: true, authEnabled: true, isAuthenticated: false, isDevelopmentIdentity: false, session: null })
    );
    assert.equal(earlyGuest.view, 'landing');

    const earlyUser = await resolveBrandLogoClickDestination(
      { ready: false, authEnabled: true, isAuthenticated: false, session: null },
      async () => ({
        ready: true,
        authEnabled: true,
        isAuthenticated: true,
        isDevelopmentIdentity: false,
        session: { provider: 'supabase', isDevelopmentSession: false, userId: 'u-real' },
      })
    );
    assert.equal(earlyUser.view, 'home');

    // Integration with real auth providers
    const supabaseGuest = createSupabaseAuthProvider({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async json() { return { authenticated: false, user: null }; },
      }),
    });
    assert.equal(resolveBrandLogoDestination(await supabaseGuest.initialize()).view, 'landing');

    const supabaseUser = createSupabaseAuthProvider({
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async json() {
          return {
            authenticated: true,
            user: { id: 'real-uuid', displayName: 'Real Learner', email: 'r@example.com' },
            session: { expiresAt: '2027-01-01T00:00:00Z' },
          };
        },
      }),
    });
    assert.equal(resolveBrandLogoDestination(await supabaseUser.initialize()).view, 'home');

    const devProvider = createDevelopmentAuthProvider({ fetchImpl: null });
    assert.equal(resolveBrandLogoDestination(await devProvider.initialize()).view, 'home');
  });

  it('keeps AppHeader and AppFooter free of duplicated auth logic and wired to centralized logo destination', () => {
    const appSrc = fs.readFileSync('src/App.jsx', 'utf8');
    const headerSrc = fs.readFileSync('src/components/AppHeader.jsx', 'utf8');
    const footerSrc = fs.readFileSync('src/components/AppFooter.jsx', 'utf8');

    assert.equal(appSrc.includes('resolveBrandLogoDestination(auth)'), true);
    assert.equal(appSrc.includes('resolveBrandLogoClickDestination(auth, auth.refresh)'), true);
    assert.equal(appSrc.includes('logoDestination={brandLogoTarget.view}'), true);
    assert.equal(appSrc.includes('onLogoClick={handleBrandLogoClick}'), true);

    for (const [name, src] of [['AppHeader', headerSrc], ['AppFooter', footerSrc]]) {
      assert.equal(src.includes('logoDestination ='), true, `${name} must accept logoDestination`);
      assert.equal(src.includes('onLogoClick = null'), true, `${name} must accept onLogoClick`);
      assert.equal(src.includes('useAuth'), false, `${name} must not duplicate useAuth`);
      assert.equal(src.includes('authEnabled'), false, `${name} must not read authEnabled directly`);
      assert.equal(src.includes('isDevelopmentIdentity'), false, `${name} must not inspect dev identity`);
      assert.equal(src.includes('simular-development-user'), false, `${name} must not hardcode dev user ID`);
    }

    // Bundle boundary: App.jsx must NOT statically import platformStats
    const staticAppImports = appSrc.split('\n').filter((line) => /^\s*import\s+/.test(line) && !line.includes('import('));
    assert.equal(staticAppImports.some((line) => line.includes('platformStats')), false);
  });
});
