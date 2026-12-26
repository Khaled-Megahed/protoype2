export const VALID_VIEWS = new Set([
  'landing',
  'home',
  'explore',
  'workspace',
  'ide',
  'arena',
  'practice',
  'progress',
  'profile',
  'auth',
  'verify',
  'design-system',
]);

export const VALID_AUTH_MODES = new Set(['login', 'register', 'recover']);

export function isPublicRoute(route = {}) {
  const view = route?.view || 'landing';
  if (route?.lesson) return false;
  return (
    view === 'landing' ||
    view === 'auth' ||
    view === 'verify' ||
    view === 'arena' ||
    view === 'design-system'
  );
}

export const VALID_PRACTICE_MODES = new Set(['guided', 'exam']);
export const VALID_PRACTICE_DIFFS = new Set(['foundations', 'exam', 'edge']);
export const VALID_PRACTICE_COUNTS = new Set([5, 10, 15]);
export const VALID_PRACTICE_TOPICS = new Set([
  'all',
  'weak',
  'stack-trace',
  'queue-trace',
  'linear-search-trace',
  'binary-search-trace',
  'memory-address',
  'complexity',
]);

export const VALID_LESSONS = new Set([
  'ds-intro',
  'stack',
  'queue',
  'algo-intro',
  'linear-search',
  'binary-search',
  'cpu-scheduling',
]);

export const VALID_SUBJECTS = new Set([
  'data-structures',
  'algorithms',
  'operating-systems',
  'computer-architecture',
]);

export function normalizeSubjectId(raw) {
  if (raw === 'architecture') return 'computer-architecture';
  return raw && VALID_SUBJECTS.has(raw) ? raw : null;
}

export const VALID_WORKSTATION_TOPICS = new Set([
  'stack',
  'queue',
  'linear-search',
  'binary-search',
  'cpu',
  'compare-search',
  'compare-ds',
  'compare-cpu',
]);

export function normalizeWorkstationComp(raw) {
  if (raw === 'array' || raw === 'bubble-sort') return 'binary-search';
  return VALID_WORKSTATION_TOPICS.has(raw) ? raw : 'stack';
}

export function parseAppLocation(
  search = '',
  { fallbackLang = 'ar', fallbackTheme = 'light' } = {},
  pathname = ''
) {
  const safeSearch = typeof search === 'string' ? search : '';
  const safePath = typeof pathname === 'string' ? pathname.replace(/\/+$/, '') : '';
  const params = new URLSearchParams(safeSearch.startsWith('?') ? safeSearch : safeSearch ? `?${safeSearch}` : '');

  const rawLang = params.get('lang');
  const hasExplicitLang = rawLang === 'ar' || rawLang === 'en';
  const lang = hasExplicitLang ? rawLang : fallbackLang === 'en' ? 'en' : 'ar';

  const rawTheme = params.get('theme');
  const hasExplicitTheme = rawTheme === 'dark' || rawTheme === 'light';
  const theme = hasExplicitTheme ? rawTheme : fallbackTheme === 'dark' ? 'dark' : 'light';

  const rawCert = params.get('cert');
  let p = null;
  let vm = safePath.match(/^\/verify\/([A-Za-z0-9_-]{6,64})$/);
  if (vm) p = { v: 'verify', c: vm[1] };
  else if (safePath === '/arena/profile') p = { v: 'arena', at: 'profile' };
  else if (/^\/arena\/ranking(\/(global|weekly|monthly))?$/.test(safePath)) {
    p = { v: 'arena', at: 'ranking', sc: safePath.split('/')[3] || 'global' };
  } else if (safePath === '/arena/ranking/topic' || safePath.startsWith('/arena/ranking/topic/')) {
    let tp = 'all';
    try { tp = decodeURIComponent(safePath.slice(21)).trim() || 'all'; } catch { tp = 'all'; }
    p = { v: 'arena', at: 'ranking', sc: 'topic', tp };
  } else if (safePath === '/certificates') p = { v: 'progress', pt: 'certificates' };
  else if ((vm = safePath.match(/^\/certificates\/([A-Za-z0-9_-]{6,64})$/))) {
    p = { v: 'progress', pt: 'certificates', c: vm[1] };
  } else if (/^\/profile(\/(overview|achievements|certificates|activity|settings))?$/.test(safePath)) {
    p = { v: 'profile', prt: safePath.split('/')[2] || null };
  } else if (/^\/auth(\/(login|register|recover))?$/.test(safePath)) {
    p = { v: 'auth', am: safePath.split('/')[2] || null };
  }

  const rawLesson = params.get('lesson');
  const lesson = rawLesson && VALID_LESSONS.has(rawLesson) ? rawLesson : null;
  const rawSub = params.get('sub');
  const sub = lesson && rawSub && rawSub.trim() ? rawSub.trim() : null;

  const rawView = p?.v || params.get('view') || 'landing';
  const mappedView = rawView === 'lab' ? 'explore' : rawView;
  const view = lesson ? 'explore' : VALID_VIEWS.has(mappedView) ? mappedView : 'landing';

  const rawSubject = params.get('subject');
  const subject = !lesson && view === 'explore' ? normalizeSubjectId(rawSubject) : null;

  const comp = view === 'workspace' ? normalizeWorkstationComp(params.get('comp')) : null;
  const simo = params.get('simo') === '1';

  const rawAuthMode = p?.am || params.get('auth');
  const authMode = view === 'auth' && VALID_AUTH_MODES.has(rawAuthMode) ? rawAuthMode : view === 'auth' ? 'login' : null;
  const rawProblem = params.get('problem');
  const problem =
    view === 'arena' && rawProblem && /^[a-z0-9-]{2,64}$/.test(rawProblem.trim())
      ? rawProblem.trim()
      : null;
  const rt = params.get('tab');
  const rs = params.get('scope');
  const arenaTab = view === 'arena' ? p?.at || (rt === 'ranking' || rt === 'profile' ? rt : 'challenges') : null;
  const rankingScope =
    view === 'arena' && arenaTab === 'ranking'
      ? p?.sc || (['global', 'weekly', 'monthly', 'topic'].includes(rs) ? rs : 'global')
      : null;
  const rankingTopic =
    view === 'arena' && arenaTab === 'ranking' && rankingScope === 'topic'
      ? p?.tp || params.get('topic') || 'all'
      : null;
  const progressTab =
    view === 'progress' ? p?.pt || (rt === 'certificates' ? 'certificates' : 'overview') : null;
  const profileTab =
    view === 'profile'
      ? p?.prt || (['achievements', 'certificates', 'activity', 'settings'].includes(rt) ? rt : 'overview')
      : null;
  const certId =
    p?.c ||
    ((view === 'verify' || view === 'progress') && rawCert && /^[A-Za-z0-9_-]{6,64}$/.test(rawCert.trim())
      ? rawCert.trim()
      : null);
  const rawNext = params.get('next');
  const next =
    view === 'auth' && rawNext && VALID_VIEWS.has(rawNext) && rawNext !== 'auth' ? rawNext : null;

  let practice = null;
  if (view === 'practice') {
    const rawTopic = params.get('topic');
    const rawMode = params.get('mode');
    const rawDiff = params.get('diff');
    const rawCount = Number(params.get('count'));
    const rawMistake = params.get('mistake');
    const rawSeed = params.get('seed');
    practice = {
      topic: rawTopic && VALID_PRACTICE_TOPICS.has(rawTopic) ? rawTopic : 'all',
      mode: rawMode && VALID_PRACTICE_MODES.has(rawMode) ? rawMode : 'guided',
      diff: rawDiff && VALID_PRACTICE_DIFFS.has(rawDiff) ? rawDiff : 'exam',
      count: VALID_PRACTICE_COUNTS.has(rawCount) ? rawCount : 5,
      mistake: rawMistake && /^[A-Za-z0-9_-]{2,48}$/.test(rawMistake.trim()) ? rawMistake.trim().toUpperCase() : null,
      seed: rawSeed && /^[A-Za-z0-9_-]{1,32}$/.test(rawSeed.trim()) ? rawSeed.trim() : null,
    };
  }

  return {
    view,
    subject,
    lesson,
    sub,
    comp,
    authMode,
    problem,
    arenaTab,
    rankingScope,
    rankingTopic,
    progressTab,
    profileTab,
    certId,
    next,
    practice,
    lang,
    theme,
    simo,
    hasExplicitLang,
    hasExplicitTheme,
  };
}

export function buildAppSearch(state = {}) {
  const params = new URLSearchParams();
  const view = VALID_VIEWS.has(state.view) ? state.view : 'landing';
  const lesson = state.lesson && VALID_LESSONS.has(state.lesson) ? state.lesson : null;
  const subject =
    !lesson && view === 'explore' ? normalizeSubjectId(state.subject) : null;

  if (lesson) {
    params.set('lesson', lesson);
    if (typeof state.sub === 'string' && state.sub.trim()) {
      params.set('sub', state.sub.trim());
    }
  } else if (view !== 'landing') {
    params.set('view', view);
    if (subject) {
      params.set('subject', subject);
    }
    if (view === 'workspace') {
      params.set('comp', normalizeWorkstationComp(state.comp));
    }
    if (view === 'auth') {
      if (state.authMode && VALID_AUTH_MODES.has(state.authMode) && state.authMode !== 'login') {
        params.set('auth', state.authMode);
      }
      if (state.next && VALID_VIEWS.has(state.next) && state.next !== 'auth') {
        params.set('next', state.next);
      }
    }
    if (view === 'arena') {
      if (state.arenaTab === 'ranking' || state.arenaTab === 'profile') {
        params.set('tab', state.arenaTab);
        if (state.arenaTab === 'ranking' && state.rankingScope && state.rankingScope !== 'global') {
          params.set('scope', state.rankingScope);
        }
        if (state.arenaTab === 'ranking' && state.rankingScope === 'topic' && state.rankingTopic && state.rankingTopic !== 'all') {
          params.set('topic', state.rankingTopic);
        }
      } else if (state.problem && /^[a-z0-9-]{2,64}$/.test(String(state.problem).trim())) {
        params.set('problem', String(state.problem).trim());
      }
    }
    if (view === 'progress' && state.progressTab === 'certificates') {
      params.set('tab', 'certificates');
      if (state.certId && /^[A-Za-z0-9_-]{6,64}$/.test(String(state.certId).trim())) {
        params.set('cert', String(state.certId).trim());
      }
    }
    if (view === 'profile' && state.profileTab && state.profileTab !== 'overview') {
      params.set('tab', state.profileTab);
    }
    if (view === 'verify' && state.certId && /^[A-Za-z0-9_-]{6,64}$/.test(String(state.certId).trim())) {
      params.set('cert', String(state.certId).trim());
    }
    if (view === 'practice' && state.practice && typeof state.practice === 'object') {
      const p = state.practice;
      if (p.topic && VALID_PRACTICE_TOPICS.has(p.topic) && p.topic !== 'all') {
        params.set('topic', p.topic);
      }
      if (p.mode && VALID_PRACTICE_MODES.has(p.mode) && p.mode !== 'guided') {
        params.set('mode', p.mode);
      }
      if (p.diff && VALID_PRACTICE_DIFFS.has(p.diff) && p.diff !== 'exam') {
        params.set('diff', p.diff);
      }
      const numCount = Number(p.count);
      if (VALID_PRACTICE_COUNTS.has(numCount) && numCount !== 5) {
        params.set('count', String(numCount));
      }
      if (p.mistake && /^[A-Za-z0-9_-]{2,48}$/.test(String(p.mistake).trim())) {
        params.set('mistake', String(p.mistake).trim().toUpperCase());
      }
      if (p.seed && /^[A-Za-z0-9_-]{1,32}$/.test(String(p.seed).trim())) {
        params.set('seed', String(p.seed).trim());
      }
    }
  }

  if (state.lang === 'en') {
    params.set('lang', 'en');
  }

  const query = params.toString();
  return query ? `?${query}` : '';
}

const LESSON_TITLES = {
  'ds-intro': {
    ar: 'مقدمة في هياكل البيانات',
    en: 'Data Structures Intro',
  },
  stack: {
    ar: 'المكدس (Stack)',
    en: 'Stack (LIFO)',
  },
  queue: {
    ar: 'الطابور (Queue)',
    en: 'Queue (FIFO)',
  },
  'algo-intro': {
    ar: 'مقدمة في الخوارزميات',
    en: 'Algorithms Intro',
  },
  'linear-search': {
    ar: 'البحث الخطي (Linear Search)',
    en: 'Linear Search',
  },
  'binary-search': {
    ar: 'البحث الثنائي (Binary Search)',
    en: 'Binary Search',
  },
  'cpu-scheduling': {
    ar: 'جدولة المعالج (CPU Scheduling)',
    en: 'CPU Scheduling',
  },
};

const SUBJECT_TITLES = {
  'data-structures': { ar: 'هياكل البيانات', en: 'Data Structures' },
  algorithms: { ar: 'الخوارزميات', en: 'Algorithms' },
  'operating-systems': { ar: 'أنظمة التشغيل', en: 'Operating Systems' },
  'computer-architecture': { ar: 'المنطق الرقمي وعمارة الحاسب', en: 'Digital Logic & Architecture' },
};

const WORKSTATION_TITLES = {
  stack: { ar: 'المكدس', en: 'Stack' },
  queue: { ar: 'الطابور', en: 'Queue' },
  'linear-search': { ar: 'البحث الخطي', en: 'Linear Search' },
  'binary-search': { ar: 'البحث الثنائي', en: 'Binary Search' },
  cpu: { ar: 'جدولة المعالج', en: 'CPU Scheduler' },
  'compare-search': { ar: 'الخطي ضد الثنائي', en: 'Linear vs Binary' },
  'compare-ds': { ar: 'المكدس ضد الطابور', en: 'Stack vs Queue' },
  'compare-cpu': { ar: 'FCFS ضد Round Robin', en: 'FCFS vs Round Robin' },
};

export function buildDocumentTitle({
  view = 'landing',
  lesson = null,
  subject = null,
  comp = null,
  problem = null,
  lang = 'ar',
} = {}) {
  const isAr = lang !== 'en';
  const brand = isAr ? 'سيميولار — SIMULAR' : 'SIMULAR';

  if (lesson && LESSON_TITLES[lesson]) {
    const label = isAr ? LESSON_TITLES[lesson].ar : LESSON_TITLES[lesson].en;
    return `${label} | ${brand}`;
  }

  if (view === 'explore') {
    const normSubject = normalizeSubjectId(subject);
    if (normSubject && SUBJECT_TITLES[normSubject]) {
      const label = isAr ? SUBJECT_TITLES[normSubject].ar : SUBJECT_TITLES[normSubject].en;
      return `${label} | ${brand}`;
    }
    return isAr ? `استكشف الدروس | ${brand}` : `Explore Lessons | ${brand}`;
  }

  if (view === 'home') {
    return isAr ? `الرئيسية | ${brand}` : `Home | ${brand}`;
  }

  if (view === 'workspace') {
    const normComp = normalizeWorkstationComp(comp);
    const topicLabel = WORKSTATION_TITLES[normComp]
      ? isAr
        ? WORKSTATION_TITLES[normComp].ar
        : WORKSTATION_TITLES[normComp].en
      : '';
    if (topicLabel) {
      return isAr
        ? `المساحة الحرة: ${topicLabel} | ${brand}`
        : `Workspace: ${topicLabel} | ${brand}`;
    }
    return isAr ? `المساحة الحرة | ${brand}` : `Free Workspace | ${brand}`;
  }

  if (view === 'progress') {
    return isAr ? `تقدّمي | ${brand}` : `Progress | ${brand}`;
  }

  if (view === 'profile') {
    return isAr ? `ملفي الشخصي | ${brand}` : `Learner Profile | ${brand}`;
  }

  if (view === 'ide') {
    return isAr ? `محرر بايثون | ${brand}` : `Python IDE | ${brand}`;
  }

  if (view === 'arena') {
    if (problem && /^[a-z0-9-]{2,64}$/.test(String(problem).trim())) {
      const slug = String(problem).trim();
      return isAr ? `${slug} — ساحة التحديات | ${brand}` : `${slug} — Arena Challenges | ${brand}`;
    }
    return isAr ? `ساحة التحديات | ${brand}` : `Arena Challenges | ${brand}`;
  }

  if (view === 'auth') {
    return isAr ? `الحساب وتسجيل الدخول | ${brand}` : `Account & Sign In | ${brand}`;
  }

  if (view === 'verify') {
    return isAr ? `التحقق من الشهادة | ${brand}` : `Verify Certificate | ${brand}`;
  }

  if (view === 'practice') {
    return isAr ? `تدرّب واختبر نفسك | ${brand}` : `Practice & Exam | ${brand}`;
  }

  if (view === 'design-system') {
    return isAr ? `نظام التصميم | ${brand}` : `Design System | ${brand}`;
  }

  return isAr
    ? 'سيميولار — SIMULAR | مختبر علوم الحاسب التفاعلي'
    : 'SIMULAR | Interactive Computer Science Lab';
}
