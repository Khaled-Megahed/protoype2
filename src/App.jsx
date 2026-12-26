import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { SimoChatLauncher } from './components/SimoChatLauncher';
import { AppErrorBoundary } from './components/ui/AppErrorBoundary';
import { SimoLoader } from './components/ui/SimoLoader';
import {
  getCodesForTrackChallenge,
  getConceptKeyForCode,
  getPracticeFamilyForCode,
} from './data/misconceptionIndex';
import {
  recordMistake,
  recordMistakeBatch,
  recordRemediationSuccess,
  summarizeMistakes,
} from './utils/mistakeTracker';
import {
  getPracticeSummary,
  recordPracticeSession,
  recordQuestionEvidence,
  setPracticeStorageScope,
} from './utils/practiceHistory';
import {
  TRACK_META,
  getAllTracksSummary,
  getTrackStats,
  loadPersistedPrefs,
  loadPersistedStats,
  loadSavedLabsCount,
  savePersistedPrefs,
  savePersistedStats,
  setProgressStorageScope,
} from './utils/trackProgress';
import { useAuth } from './hooks/useAuth';
import {
  resolveBrandLogoClickDestination,
  resolveBrandLogoDestination,
  resolveNavbarState,
} from './auth/brandDestination';
import {
  buildAppSearch,
  buildDocumentTitle,
  isPublicRoute,
  normalizeWorkstationComp,
  parseAppLocation,
} from './utils/urlRouter';
const LandingView = lazy(() =>
  import('./views/LandingView').then((m) => ({ default: m.LandingView }))
);

const AuthView = lazy(() =>
  import('./views/AuthView').then((m) => ({ default: m.AuthView }))
);
const ContainerIdeView = lazy(() =>
  import('./views/ContainerIdeView').then((m) => ({ default: m.ContainerIdeView }))
);
const ArenaView = lazy(() =>
  import('./views/ArenaView').then((m) => ({ default: m.ArenaView }))
);
const VerifyCertificateView = lazy(() =>
  import('./views/VerifyCertificateView').then((m) => ({ default: m.VerifyCertificateView }))
);
const ProfileView = lazy(() =>
  import('./views/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const AppFooter = lazy(() =>
  import('./components/AppFooter').then((m) => ({ default: m.AppFooter }))
);

const AiGuideDrawer = lazy(() =>
  import('./components/AiGuideDrawer').then((m) => ({ default: m.AiGuideDrawer }))
);
const SimoTutorialGuide = lazy(() =>
  import('./components/SimoTutorialGuide').then((m) => ({ default: m.SimoTutorialGuide }))
);
const ExploreView = lazy(() =>
  import('./views/ExploreView').then((m) => ({ default: m.ExploreView }))
);
const StudentHomeView = lazy(() =>
  import('./views/StudentHomeView').then((m) => ({ default: m.StudentHomeView }))
);
const LessonStudyView = lazy(() =>
  import('./views/LessonStudyView').then((m) => ({ default: m.LessonStudyView }))
);
const FreeWorkspaceView = lazy(() =>
  import('./views/FreeWorkspaceView').then((m) => ({ default: m.FreeWorkspaceView }))
);
const ProgressView = lazy(() =>
  import('./views/ProgressView').then((m) => ({ default: m.ProgressView }))
);
const PracticeView = lazy(() =>
  import('./views/PracticeView').then((m) => ({ default: m.PracticeView }))
);
const DesignSystemView = lazy(() =>
  import('./views/DesignSystemView').then((m) => ({ default: m.DesignSystemView }))
);

const DEFAULT_PRACTICE = {
  topic: 'all',
  mode: 'guided',
  diff: 'exam',
  count: 5,
  mistake: null,
  seed: null,
};

const toTop = () => window.scrollTo({ top: 0, behavior: 'auto' });
const normPractice = (o = {}) => ({
  ...DEFAULT_PRACTICE,
  ...o,
  mode: o?.mode === 'exam' ? 'exam' : 'guided',
  count: [5, 10, 15].includes(Number(o?.count)) ? Number(o.count) : 5,
});

const readLiteProfile = (pid) => {
  try {
    const p = JSON.parse(localStorage.getItem(`simular:profile:v1:${pid}`) || 'null');
    return p && typeof p === 'object' ? { displayName: p.displayName || null, avatarId: p.avatarId || null } : null;
  } catch {
    return null;
  }
};

export function App() {
  const initialRouteRef = useMemo(() => {
    const savedPrefs = loadPersistedPrefs();
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    return parseAppLocation(
      search,
      { fallbackLang: savedPrefs.lang, fallbackTheme: savedPrefs.theme },
      pathname
    );
  }, []);
  const savedStats = useMemo(() => loadPersistedStats(), []);

  const [activeView, setActiveView] = useState(initialRouteRef.view);
  const [selectedSubjectId, setSelectedSubjectId] = useState(initialRouteRef.subject);
  const [activeLessonId, setActiveLessonId] = useState(
    initialRouteRef.lesson || savedStats.activeLessonId || 'stack'
  );
  const [studyingLessonId, setStudyingLessonId] = useState(initialRouteRef.lesson);
  const [activeSubLessonId, setActiveSubLessonId] = useState(initialRouteRef.sub);
  const [workspaceInitComp, setWorkspaceInitComp] = useState(
    initialRouteRef.comp || 'stack'
  );
  const [practiceRoute, setPracticeRoute] = useState(
    initialRouteRef.practice || DEFAULT_PRACTICE
  );
  const [practiceSummary, setPracticeSummary] = useState(() => getPracticeSummary());
  const [lang, setLang] = useState(initialRouteRef.lang);
  const [theme, setTheme] = useState(initialRouteRef.theme);
  const [arenaProblemSlug, setArenaProblemSlug] = useState(initialRouteRef.problem || null);
  const [arenaTab, setArenaTab] = useState(initialRouteRef.arenaTab || 'challenges');
  const [rankingScope, setRankingScope] = useState(initialRouteRef.rankingScope || 'global');
  const [rankingTopic, setRankingTopic] = useState(initialRouteRef.rankingTopic || 'all');
  const [progressTab, setProgressTab] = useState(initialRouteRef.progressTab || 'overview');
  const [profileTab, setProfileTab] = useState(initialRouteRef.profileTab || 'overview');
  const [verifyCertId, setVerifyCertId] = useState(initialRouteRef.certId || null);
  const [authMode, setAuthMode] = useState(initialRouteRef.authMode || 'login');
  const auth = useAuth();
  const activePrincipalId = auth.user?.id || null;
  const navbarState = resolveNavbarState(auth);
  const storageScope =
    auth.sessionType === 'demo' || auth.isDemoSession
      ? 'demo'
      : auth.isAuthenticated && auth.user?.id
      ? `acct:${auth.user.id}`
      : 'public';
  const [localProfileOverride, setLocalProfileOverride] = useState(() =>
    activePrincipalId ? readLiteProfile(activePrincipalId) : null
  );
  const profileIdentity = auth.user
    ? {
        displayName: localProfileOverride?.displayName || auth.user.displayName || (lang === 'ar' ? 'متعلّم' : 'Learner'),
        avatarId: localProfileOverride?.avatarId || auth.user.avatarId || 'simo-owl',
      }
    : null;

  useEffect(() => {
    if (!activePrincipalId) {
      setLocalProfileOverride(null);
      return undefined;
    }
    const sync = () => setLocalProfileOverride(readLiteProfile(activePrincipalId));
    sync();
    const onSt = (e) => {
      if (e.key === `simular:profile:v1:${activePrincipalId}`) sync();
    };
    window.addEventListener('storage', onSt);
    window.addEventListener('simular:profile-updated', sync);
    return () => {
      window.removeEventListener('storage', onSt);
      window.removeEventListener('simular:profile-updated', sync);
    };
  }, [activePrincipalId]);

  const [completedStagesCount, setCompletedStagesCount] = useState(
    () => getTrackStats('stack').completed
  );
  const [predictionsCorrect, setPredictionsCorrect] = useState(savedStats.predictionsCorrect);
  const [predictionsTotal, setPredictionsTotal] = useState(savedStats.predictionsTotal);
  const [hintCount, setHintCount] = useState(savedStats.hintCount);
  const [diagnosedMistakes, setDiagnosedMistakes] = useState(savedStats.diagnosedMistakes);
  const [visitedStandalone, setVisitedStandalone] = useState(() =>
    initialRouteRef.lesson === 'cpu-scheduling' &&
    !savedStats.visitedStandalone.includes('cpu-scheduling')
      ? [...savedStats.visitedStandalone, 'cpu-scheduling']
      : savedStats.visitedStandalone
  );
  const [savedLabsCount, setSavedLabsCount] = useState(() => loadSavedLabsCount());
  const prevStorageScopeRef = useRef(null);

  // Isolate client-side learning progress, stats, saved labs & practice history per session scope
  useEffect(() => {
    if (!auth.ready && auth.authEnabled) return;
    if (prevStorageScopeRef.current === storageScope) return;
    prevStorageScopeRef.current = storageScope;
    setProgressStorageScope(storageScope === 'public' ? 'public' : storageScope);
    setPracticeStorageScope(storageScope === 'public' ? 'public' : storageScope);
    const scoped = loadPersistedStats();
    setActiveLessonId(initialRouteRef.lesson || scoped.activeLessonId || 'stack');
    setCompletedStagesCount(getTrackStats('stack').completed);
    setPredictionsCorrect(scoped.predictionsCorrect);
    setPredictionsTotal(scoped.predictionsTotal);
    setHintCount(scoped.hintCount);
    setDiagnosedMistakes(scoped.diagnosedMistakes);
    setVisitedStandalone(scoped.visitedStandalone);
    setSavedLabsCount(loadSavedLabsCount());
    setPracticeSummary(getPracticeSummary());
  }, [auth.ready, auth.authEnabled, storageScope, initialRouteRef.lesson]);
  const [simoOpen, setSimoOpen] = useState(initialRouteRef.simo);
  const [simoMounted, setSimoMounted] = useState(initialRouteRef.simo);
  const [isCompactViewport, setIsCompactViewport] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 1179px)').matches
  );
  const simoLauncherRef = useRef(null);

  useEffect(() => {
    const mq = typeof window !== 'undefined' ? window.matchMedia?.('(max-width: 1179px)') : null;
    if (!mq) return undefined;
    const onChange = (e) => setIsCompactViewport(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  const [viewSimoContext, setViewSimoContext] = useState(null);
  const [chatFlyingSteps, setChatFlyingSteps] = useState([]);
  const [chatFlyingActive, setChatFlyingActive] = useState(false);
  const [chatFlyingStep, setChatFlyingStep] = useState(0);
  const [chatFlyingRunId, setChatFlyingRunId] = useState(0);

  const handleOpenSimo = useCallback(() => {
    setSimoMounted(true);
    setSimoOpen(true);
  }, []);

  const handleLaunchFlyingDemo = useCallback((plan) => {
    if (!plan || !Array.isArray(plan.steps) || plan.steps.length === 0) return;
    setSimoOpen(false);
    setChatFlyingSteps(plan.steps);
    setChatFlyingStep(0);
    setChatFlyingRunId((id) => id + 1);
    setChatFlyingActive(true);
  }, []);

  const handleToggleSimo = useCallback(() => {
    setSimoMounted(true);
    setSimoOpen((v) => !v);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    savePersistedPrefs({ theme, lang });
  }, [theme, lang]);

  useEffect(() => {
    savePersistedStats({
      activeLessonId,
      predictionsCorrect,
      predictionsTotal,
      hintCount,
      diagnosedMistakes,
      visitedStandalone,
    });
  }, [
    activeLessonId,
    predictionsCorrect,
    predictionsTotal,
    hintCount,
    diagnosedMistakes,
    visitedStandalone,
  ]);

  const syncBrowserUrl = useCallback((nextRoute, { replace = false } = {}) => {
    if (typeof window === 'undefined') return;
    const nextSearch = buildAppSearch(nextRoute);
    const target = `/${nextSearch}`;
    const current = `${window.location.pathname}${window.location.search}`;
    if (target === current) return;
    if (replace) {
      window.history.replaceState(null, '', target);
    } else {
      window.history.pushState(null, '', target);
    }
  }, []);

  const currentRouteState = {
    view: activeView,
    subject: selectedSubjectId,
    lesson: studyingLessonId,
    sub: activeSubLessonId,
    comp: workspaceInitComp,
    practice: activeView === 'practice' ? practiceRoute : null,
    problem: activeView === 'arena' ? arenaProblemSlug : null,
    arenaTab: activeView === 'arena' ? arenaTab : null,
    rankingScope: activeView === 'arena' ? rankingScope : null,
    rankingTopic: activeView === 'arena' ? rankingTopic : null,
    progressTab: activeView === 'progress' ? progressTab : null,
    profileTab: activeView === 'profile' ? profileTab : null,
    certId: activeView === 'verify' ? verifyCertId : null,
    authMode: activeView === 'auth' ? authMode : null,
    lang,
  };

  // Normalize initial history entry so Back/Forward stays aligned with parsed route
  useEffect(() => {
    syncBrowserUrl(currentRouteState, { replace: true });
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restore full view/lesson/subject/workspace state on browser Back/Forward
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onPopState = () => {
      const prefs = loadPersistedPrefs();
      const parsed = parseAppLocation(
        window.location.search,
        { fallbackLang: prefs.lang, fallbackTheme: prefs.theme },
        window.location.pathname
      );
      setViewSimoContext(null);
      setChatFlyingActive(false);
      setActiveView(parsed.view);
      setSelectedSubjectId(parsed.subject);
      setStudyingLessonId(parsed.lesson);
      setActiveSubLessonId(parsed.sub);
      setArenaProblemSlug(parsed.problem || null);
      setArenaTab(parsed.arenaTab || 'challenges');
      setRankingScope(parsed.rankingScope || 'global');
      setRankingTopic(parsed.rankingTopic || 'all');
      setProgressTab(parsed.progressTab || 'overview');
      setProfileTab(parsed.profileTab || 'overview');
      setVerifyCertId(parsed.certId || null);
      if (parsed.authMode) {
        setAuthMode(parsed.authMode);
      }
      if (parsed.lesson) {
        setActiveLessonId(parsed.lesson);
        if (parsed.lesson === 'cpu-scheduling') {
          setVisitedStandalone((prev) =>
            prev.includes('cpu-scheduling') ? prev : [...prev, 'cpu-scheduling']
          );
        }
      }
      if (parsed.view === 'workspace') {
        setWorkspaceInitComp(parsed.comp || 'stack');
      }
      if (parsed.view === 'practice') {
        setPracticeRoute(parsed.practice || DEFAULT_PRACTICE);
      }
      if (parsed.hasExplicitLang) {
        setLang(parsed.lang);
      }
      if (parsed.hasExplicitTheme) {
        setTheme(parsed.theme);
      }
      toTop();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Dynamic localized document title per route/lesson/topic
  useEffect(() => {
    document.title = buildDocumentTitle({
      view: activeView,
      lesson: studyingLessonId,
      subject: selectedSubjectId,
      comp: workspaceInitComp,
      problem: activeView === 'arena' ? arenaProblemSlug : null,
      lang,
    });
  }, [activeView, studyingLessonId, selectedSubjectId, workspaceInitComp, arenaProblemSlug, lang]);

  const handleToggleLang = () => {
    const nextLang = lang === 'ar' ? 'en' : 'ar';
    setLang(nextLang);
    syncBrowserUrl({ ...currentRouteState, lang: nextLang }, { replace: true });
  };

  const handleToggleTheme = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  }, []);

  const clearViewContext = () => {
    setViewSimoContext(null);
    setChatFlyingActive(false);
    setStudyingLessonId(null);
    setActiveSubLessonId(null);
  };

  const handleNavigate = useCallback(
    (view) => {
      clearViewContext();
      if (view === 'explore') setSelectedSubjectId(null);
      setArenaProblemSlug(null);
      setArenaTab('challenges');
      if (view === 'progress') setProgressTab('overview');
      if (view === 'profile') setProfileTab('overview');
      setActiveView(view);
      syncBrowserUrl({
        view,
        comp: view === 'workspace' ? workspaceInitComp : null,
        practice: view === 'practice' ? practiceRoute : null,
        lang,
      });
      toTop();
    },
    [syncBrowserUrl, workspaceInitComp, practiceRoute, lang]
  );

  const handleOpenAuth = useCallback(
    (mode = 'login', next = null) => {
      const cleanMode = mode === 'register' || mode === 'recover' ? mode : 'login';
      clearViewContext();
      setArenaProblemSlug(null);
      setAuthMode(cleanMode);
      setActiveView('auth');
      syncBrowserUrl({ view: 'auth', authMode: cleanMode, next, lang });
      toTop();
    },
    [syncBrowserUrl, lang]
  );

  const openProfileTab = useCallback(
    (tab = 'overview') => {
      clearViewContext();
      setArenaProblemSlug(null);
      setProfileTab(tab);
      setActiveView('profile');
      syncBrowserUrl({ view: 'profile', profileTab: tab, lang });
      toTop();
    },
    [syncBrowserUrl, lang]
  );

  const handleSelectSubject = useCallback(
    (subjectId) => {
      setSelectedSubjectId(subjectId || null);
      setStudyingLessonId(null);
      setActiveSubLessonId(null);
      setActiveView('explore');
      syncBrowserUrl({ view: 'explore', subject: subjectId || null, lang });
      toTop();
    },
    [syncBrowserUrl, lang]
  );

  const handleOpenLesson = useCallback(
    (lessonId, subLessonId = null) => {
      const cleanSub = typeof subLessonId === 'string' && subLessonId.trim() ? subLessonId.trim() : null;
      clearViewContext();
      setActiveLessonId(lessonId);
      setStudyingLessonId(lessonId);
      setActiveSubLessonId(cleanSub);
      setActiveView('explore');
      if (lessonId === 'cpu-scheduling') {
        setVisitedStandalone((prev) =>
          prev.includes('cpu-scheduling') ? prev : [...prev, 'cpu-scheduling']
        );
      }
      syncBrowserUrl({ view: 'explore', lesson: lessonId, sub: cleanSub, lang });
      toTop();
    },
    [syncBrowserUrl, lang]
  );

  const handleOpenPractice = useCallback(
    (opts = {}) => {
      const nextPractice = normPractice(opts);
      clearViewContext();
      setPracticeRoute(nextPractice);
      setActiveView('practice');
      syncBrowserUrl({ view: 'practice', practice: nextPractice, lang });
      toTop();
    },
    [syncBrowserUrl, lang]
  );

  const handlePracticeMistake = useCallback(
    (code) => {
      if (!code) return;
      handleOpenPractice({ topic: getPracticeFamilyForCode(code) || 'all', mistake: code });
    },
    [handleOpenPractice]
  );

  const handlePracticeRouteChange = useCallback(
    (nextConfig) => {
      const merged = normPractice(nextConfig);
      setPracticeRoute(merged);
      syncBrowserUrl({ view: 'practice', practice: merged, lang }, { replace: true });
    },
    [syncBrowserUrl, lang]
  );

  const handleSubLessonChange = useCallback(
    (subId) => {
      const cleanSub = subId || null;
      setActiveSubLessonId(cleanSub);
      syncBrowserUrl({ view: 'explore', lesson: studyingLessonId, sub: cleanSub, lang });
    },
    [syncBrowserUrl, studyingLessonId, lang]
  );

  const handleBackToExplore = useCallback(() => {
    clearViewContext();
    syncBrowserUrl({ view: 'explore', subject: selectedSubjectId, lang });
    toTop();
  }, [syncBrowserUrl, selectedSubjectId, lang]);

  const handleOpenWorkspaceComponent = useCallback(
    (compId) => {
      const normalized = normalizeWorkstationComp(compId);
      clearViewContext();
      setWorkspaceInitComp(normalized);
      setActiveView('workspace');
      syncBrowserUrl({ view: 'workspace', comp: normalized, lang });
      toTop();
    },
    [syncBrowserUrl, lang]
  );

  const handleWorkspaceTopicChange = useCallback(
    (compId) => {
      const normalized = normalizeWorkstationComp(compId);
      setWorkspaceInitComp(normalized);
      syncBrowserUrl({ view: 'workspace', comp: normalized, lang });
    },
    [syncBrowserUrl, lang]
  );

  const handleRecordPrediction = useCallback(
    ({ passed, mistakeTag, hintLevelUsed, eventKey = null }) => {
      setPredictionsTotal((n) => n + 1);
      if (passed) {
        setPredictionsCorrect((n) => n + 1);
        if (mistakeTag) {
          setDiagnosedMistakes((prev) =>
            recordRemediationSuccess(prev, {
              code: mistakeTag,
              conceptKey: getConceptKeyForCode(mistakeTag),
              points: 1,
              eventKey,
              evidenceKey: eventKey,
            })
          );
        }
      } else if (mistakeTag) {
        setDiagnosedMistakes((prev) =>
          recordMistake(
            prev,
            {
              code: mistakeTag,
            },
            { eventKey }
          )
        );
      }
      if (hintLevelUsed > 0) {
        setHintCount((h) => h + hintLevelUsed);
      }
    },
    []
  );

  const handleRecordDiagnostics = useCallback((items, meta = {}) => {
    const trackId = meta?.trackId || null;
    const eventKey = meta?.eventKey || null;
    if (Array.isArray(items) && items.length > 0) {
      setDiagnosedMistakes((prev) => recordMistakeBatch(prev, items, { eventKey }));
    } else if (meta?.allPassed && trackId) {
      const codes = getCodesForTrackChallenge(trackId);
      if (codes.length > 0) {
        setDiagnosedMistakes((prev) =>
          recordRemediationSuccess(prev, { codes, points: 1, eventKey })
        );
      }
    }
  }, []);

  const handlePracticeAnswerRecorded = useCallback(
    ({
      question,
      isCorrect,
      targetMistakeCode = null,
      eventKey = null,
      evidenceKey = null,
      seed = null,
      mistakeTitle = null,
      mistakeDetail = null,
    }) => {
      if (!question) return;
      setPredictionsTotal((n) => n + 1);
      const code = question.mistakeCode || null;
      const effectiveEvidenceKey = evidenceKey || question.id || eventKey;
      const effectiveSeed = seed || question.seed || null;

      // Record distinct-question Concept Mastery evidence immediately
      recordQuestionEvidence({
        questionId: question.id,
        family: question.family,
        difficulty: question.difficulty,
        seed: effectiveSeed,
        answered: true,
        isCorrect: Boolean(isCorrect),
      });
      setPracticeSummary(getPracticeSummary());

      if (isCorrect) {
        setPredictionsCorrect((n) => n + 1);
        const codes = [code, targetMistakeCode].filter(Boolean);
        if (codes.length > 0 || question.conceptKey) {
          setDiagnosedMistakes((prev) =>
            recordRemediationSuccess(prev, {
              codes,
              conceptKey: question.conceptKey || null,
              points: 1,
              eventKey,
              evidenceKey: effectiveEvidenceKey,
              seed: effectiveSeed,
            })
          );
        }
      } else if (code) {
        setDiagnosedMistakes((prev) =>
          recordMistake(
            prev,
            {
              code,
              title: mistakeTitle || code,
              detail: mistakeDetail || '',
            },
            { eventKey }
          )
        );
      }
    },
    []
  );

  const handlePracticeSessionComplete = useCallback((sessionSummary) => {
    recordPracticeSession(sessionSummary);
    setPracticeSummary(getPracticeSummary());
  }, []);

  const mistakeSummary = useMemo(() => summarizeMistakes(diagnosedMistakes), [diagnosedMistakes]);

  const cpuVisited = visitedStandalone.includes('cpu-scheduling');

  const baseSimoContext = useMemo(() => {
    const isAr = lang === 'ar';
    const tracksSummary = {
      ...getAllTracksSummary(),
      cpuVisited,
    };
    const viewTitles = {
      landing: isAr ? 'الصفحة الرئيسية' : 'Home',
      home: isAr ? 'مساحتي التعليمية' : 'Student Home',
      explore: isAr ? 'استكشف الدروس' : 'Explore Lessons',
      workspace: isAr ? 'المساحة الحرة' : 'Free Space',
      practice: isAr ? 'تدرّب واختبر نفسك' : 'Practice & Exam',
      progress: isAr ? 'تقرير التقدّم والأخطاء' : 'Progress & Diagnosis',
      'design-system': isAr ? 'دليل التصميم' : 'Design System',
    };
    return {
      activeView,
      pageTitle: viewTitles[activeView] || (isAr ? 'سيميولار' : 'SIMULAR'),
      lessonId: studyingLessonId || activeLessonId || 'stack',
      pageState: {
        view: activeView,
        activeLessonId,
        studyingLessonId,
        completedStagesCount,
        totalStackLessons: TRACK_META.stack.total,
        tracksSummary,
        mistakeSummary,
        practiceSummary,
        predictionsCorrect,
        predictionsTotal,
        hintCount,
        diagnosedMistakes: diagnosedMistakes.slice(0, 8),
        savedLabsCount,
      },
    };
  }, [
    lang,
    activeView,
    studyingLessonId,
    activeLessonId,
    completedStagesCount,
    cpuVisited,
    mistakeSummary,
    practiceSummary,
    predictionsCorrect,
    predictionsTotal,
    hintCount,
    diagnosedMistakes,
    savedLabsCount,
  ]);

  const effectiveSimoContext = useMemo(() => {
    if (!viewSimoContext) return baseSimoContext;
    return {
      ...baseSimoContext,
      ...viewSimoContext,
      pageState: {
        ...(baseSimoContext.pageState || {}),
        ...(viewSimoContext.pageState || {}),
      },
    };
  }, [baseSimoContext, viewSimoContext]);

  const isLabLayout =
    activeView === 'workspace' ||
    (activeView === 'explore' && Boolean(studyingLessonId));

  const isAuthHydrating = auth.authEnabled && !auth.ready;
  const hasAppAccess = !auth.authEnabled || auth.hasAppAccess || auth.isAuthenticated || auth.isDemoSession;
  const isRoutePublic = isPublicRoute({ view: activeView, lesson: studyingLessonId });
  const isProtectedBlocked = auth.authEnabled && auth.ready && !hasAppAccess && !isRoutePublic;
  const isProtectedHydrating = isAuthHydrating && !isRoutePublic;
  const isAuthScreen =
    !isProtectedHydrating && auth.authEnabled && (activeView === 'auth' || isProtectedBlocked);

  const showFooter =
    !isAuthScreen &&
    !isProtectedHydrating &&
    (activeView === 'landing' ||
      activeView === 'home' ||
      (activeView === 'explore' && !studyingLessonId) ||
      (activeView === 'arena' && !arenaProblemSlug) ||
      activeView === 'progress' ||
      activeView === 'profile');

  const brandLogoTarget = resolveBrandLogoDestination(auth);
  const handleBrandLogoClick = useCallback(async () => {
    const { view } = await resolveBrandLogoClickDestination(auth, auth.refresh);
    handleNavigate(view);
  }, [auth, handleNavigate]);

  const handleLogout = useCallback(async () => {
    if (auth.isDemoSession) {
      await auth.exitDemo();
    } else {
      await auth.signOut();
    }
    setSimoOpen(false);
    setViewSimoContext(null);
    setStudyingLessonId(null);
    setActiveView('landing');
    syncBrowserUrl({ view: 'landing', lang });
    toTop();
  }, [auth, lang, syncBrowserUrl]);

  const desktopSimoFab = !isCompactViewport && hasAppAccess ? (
    <SimoChatLauncher lang={lang} onOpen={handleOpenSimo} buttonRef={simoLauncherRef} />
  ) : null;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        {lang === 'ar' ? 'انتقل إلى المحتوى الرئيسي' : 'Skip to main content'}
      </a>

      {!isAuthScreen && (
        <AppHeader
          activeView={activeView}
          onNavigate={handleNavigate}
          logoDestination={brandLogoTarget.view}
          onLogoClick={handleBrandLogoClick}
          sessionType={navbarState.sessionType}
          onOpenAuth={handleOpenAuth}
          lang={lang}
          onToggleLang={handleToggleLang}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          showAccountControls={navbarState.showAccountControls}
          showInternalNav={navbarState.showInternalNav}
          showUserControls={navbarState.showUserControls}
          showAuthActions={navbarState.showAuthActions}
          showDemoIndicator={navbarState.showDemoIndicator}
          isAuthHydrating={navbarState.isAuthHydrating}
          auth={{
            authenticated: auth.isAuthenticated,
            isDemoSession: auth.isDemoSession,
            user: auth.user,
          }}
          profileIdentity={profileIdentity}
          showSimoLauncher={isCompactViewport}
          simoOpen={simoOpen}
          onToggleSimo={handleToggleSimo}
          simoLauncherRef={simoLauncherRef}
        />
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={`page-container ${isLabLayout ? 'page-container--lab' : ''} ${
          !showFooter ? 'page-container--full' : ''
        } ${isAuthScreen ? 'page-container--auth' : ''}`}
      >
        <AppErrorBoundary
          lang={lang}
          scope="view"
          resetKey={`${activeView}:${selectedSubjectId || ''}:${studyingLessonId || ''}:${activeSubLessonId || ''}:${workspaceInitComp || ''}:${arenaProblemSlug || ''}:${profileTab || ''}`}
          onNavigateHome={() => handleNavigate('landing')}
        >
          <Suspense fallback={<SimoLoader variant="page" lang={lang} />}>
            {isProtectedHydrating && <SimoLoader variant="page" lang={lang} />}

            {!isProtectedHydrating && (activeView === 'auth' || isProtectedBlocked) && (
              <AuthView
                lang={lang}
                theme={theme}
                initialMode={authMode}
                auth={auth}
                nextView={isProtectedBlocked ? activeView : initialRouteRef.next || null}
                isProtectedGate={isProtectedBlocked}
                nextLessonId={studyingLessonId}
                onToggleLang={handleToggleLang}
                onToggleTheme={handleToggleTheme}
                onLogoClick={handleBrandLogoClick}
                onModeChange={(nextMode) => {
                  setAuthMode(nextMode);
                  if (activeView === 'auth') {
                    syncBrowserUrl(
                      { view: 'auth', authMode: nextMode, next: initialRouteRef.next || null, lang },
                      { replace: true }
                    );
                  }
                }}
                onAuthenticated={(targetView) => {
                  const dest = targetView && targetView !== 'auth' ? targetView : 'home';
                  setActiveView(dest);
                  syncBrowserUrl({
                    view: dest,
                    progressTab: dest === 'progress' ? progressTab : null,
                    profileTab: dest === 'profile' ? profileTab : null,
                    lesson: dest === 'explore' ? studyingLessonId : null,
                    sub: dest === 'explore' ? activeSubLessonId : null,
                    lang,
                  });
                  toTop();
                }}
                onCancel={() => {
                  setStudyingLessonId(null);
                  setActiveView('landing');
                  syncBrowserUrl({ view: 'landing', lang });
                  toTop();
                }}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'landing' && (
              <LandingView
                lang={lang}
                onNavigate={handleNavigate}
                onOpenLesson={handleOpenLesson}
                onOpenCertificates={() => {
                  setProgressTab('certificates');
                  setActiveView('progress');
                  syncBrowserUrl({ view: 'progress', progressTab: 'certificates', lang });
                  toTop();
                }}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'explore' && !studyingLessonId && (
              <ExploreView
                lang={lang}
                selectedSubjectId={selectedSubjectId}
                onSelectSubject={handleSelectSubject}
                onSelectLessonToStudy={handleOpenLesson}
                onOpenWorkspaceComponent={handleOpenWorkspaceComponent}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'explore' && studyingLessonId && (
              <LessonStudyView
                key={studyingLessonId}
                lessonId={studyingLessonId}
                initialSubLessonId={activeSubLessonId}
                onSubLessonChange={handleSubLessonChange}
                onBackToExplore={handleBackToExplore}
                onRecordPrediction={handleRecordPrediction}
                lang={lang}
                theme={theme}
                onStepVisited={(st) => setCompletedStagesCount(st)}
                onRecordDiagnostics={handleRecordDiagnostics}
                simoOpen={simoOpen}
                externalGuideActive={chatFlyingActive}
                onUpdateSimoContext={setViewSimoContext}
                onOpenPractice={handleOpenPractice}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'home' && (
              <StudentHomeView
                lang={lang}
                activeLessonId={activeLessonId}
                completedStagesCount={completedStagesCount}
                predictionsCorrect={predictionsCorrect}
                predictionsTotal={predictionsTotal}
                savedLabsCount={savedLabsCount}
                activeMistakesCount={mistakeSummary.unresolvedCount}
                profileIdentity={profileIdentity}
                cpuVisited={cpuVisited}
                onOpenLesson={handleOpenLesson}
                onOpenPractice={handleOpenPractice}
                onNavigate={handleNavigate}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'workspace' && (
              <FreeWorkspaceView
                lang={lang}
                initialComponent={workspaceInitComp}
                onTopicChange={handleWorkspaceTopicChange}
                onSavedCountChange={setSavedLabsCount}
                onOpenSimo={handleOpenSimo}
                onUpdateSimoContext={setViewSimoContext}
                onNavigate={handleNavigate}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'ide' && (
              <ContainerIdeView
                lang={lang}
                theme={theme}
                onNavigate={handleNavigate}
                profileIdentity={profileIdentity}
              />
            )}

            {activeView === 'arena' && (
              <ArenaView
                lang={lang}
                theme={theme}
                initialProblemSlug={arenaProblemSlug}
                initialTab={arenaTab}
                initialRankingScope={rankingScope}
                initialRankingTopic={rankingTopic}
                profileIdentity={profileIdentity}
                onOpenAuth={handleOpenAuth}
                onOpenProfileTab={openProfileTab}
                onTabChange={(tab, scope = rankingScope, topic = rankingTopic) => {
                  setArenaTab(tab);
                  setRankingScope(scope);
                  setRankingTopic(topic);
                  if (tab !== 'challenges') setArenaProblemSlug(null);
                  syncBrowserUrl({ view: 'arena', arenaTab: tab, rankingScope: scope, rankingTopic: topic, lang });
                }}
                onProblemChange={(slug) => {
                  setArenaProblemSlug(slug);
                  setArenaTab('challenges');
                  syncBrowserUrl({ view: 'arena', problem: slug, lang });
                }}
                onOpenLesson={handleOpenLesson}
              />
            )}

            {activeView === 'verify' && (
              <VerifyCertificateView
                lang={lang}
                initialCertId={verifyCertId}
                onCertIdChange={(id) => {
                  setVerifyCertId(id);
                  syncBrowserUrl({ view: 'verify', certId: id, lang });
                }}
                onNavigate={handleNavigate}
                onOpenCertificates={() => {
                  setProgressTab('certificates');
                  setActiveView('progress');
                  syncBrowserUrl({ view: 'progress', progressTab: 'certificates', lang });
                  toTop();
                }}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'practice' && (
              <PracticeView
                lang={lang}
                initialConfig={practiceRoute}
                diagnosedMistakes={diagnosedMistakes}
                practiceSummary={practiceSummary}
                onRouteConfigChange={handlePracticeRouteChange}
                onAnswerRecorded={handlePracticeAnswerRecorded}
                onSessionComplete={handlePracticeSessionComplete}
                onHintUsed={() => setHintCount((h) => h + 1)}
                onOpenLesson={handleOpenLesson}
                onOpenSimo={handleOpenSimo}
                onUpdateSimoContext={setViewSimoContext}
                onNavigate={handleNavigate}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'progress' && (
              <ProgressView
                lang={lang}
                initialTab={progressTab}
                onTabChange={(tab) => {
                  setProgressTab(tab);
                  syncBrowserUrl({ view: 'progress', progressTab: tab, lang });
                }}
                onOpenVerify={(certId) => {
                  setVerifyCertId(certId);
                  setActiveView('verify');
                  syncBrowserUrl({ view: 'verify', certId, lang });
                }}
                onOpenProfileSettings={() => openProfileTab('settings')}
                profileIdentity={profileIdentity}
                completedStagesCount={completedStagesCount}
                predictionsCorrect={predictionsCorrect}
                predictionsTotal={predictionsTotal}
                hintCount={hintCount}
                diagnosedMistakes={diagnosedMistakes}
                cpuVisited={cpuVisited}
                practiceSummary={practiceSummary}
                onClearMistakes={() => setDiagnosedMistakes([])}
                onOpenLesson={handleOpenLesson}
                onOpenPractice={handleOpenPractice}
                onPracticeMistake={handlePracticeMistake}
              />
            )}

            {!isProtectedHydrating && !isProtectedBlocked && activeView === 'profile' && (
              <ProfileView
                lang={lang}
                theme={theme}
                auth={auth}
                sessionType={navbarState.sessionType}
                onLogout={handleLogout}
                initialTab={profileTab}
                diagnosedMistakes={diagnosedMistakes}
                visitedStandalone={visitedStandalone}
                practiceSummary={practiceSummary}
                onTabChange={(tab) => {
                  setProfileTab(tab);
                  syncBrowserUrl({ view: 'profile', profileTab: tab, lang });
                }}
                onProfileUpdated={(next) => setLocalProfileOverride(next)}
                onToggleLang={handleToggleLang}
                onToggleTheme={handleToggleTheme}
                onOpenLesson={handleOpenLesson}
                onOpenPractice={handleOpenPractice}
                onNavigate={handleNavigate}
                onOpenRanking={() => {
                  setArenaTab('ranking');
                  setRankingScope('global');
                  setArenaProblemSlug(null);
                  setActiveView('arena');
                  syncBrowserUrl({ view: 'arena', arenaTab: 'ranking', rankingScope: 'global', lang });
                }}
                onOpenCertificates={() => {
                  setProgressTab('certificates');
                  setActiveView('progress');
                  syncBrowserUrl({ view: 'progress', progressTab: 'certificates', lang });
                }}
                onOpenVerify={(certId) => {
                  setVerifyCertId(certId);
                  setActiveView('verify');
                  syncBrowserUrl({ view: 'verify', certId, lang });
                }}
              />
            )}

            {activeView === 'design-system' && (
              <DesignSystemView
                lang={lang}
                theme={theme}
                onToggleTheme={handleToggleTheme}
              />
            )}
          </Suspense>
        </AppErrorBoundary>
      </main>

      {showFooter && (
        <Suspense fallback={null}>
          <AppFooter
            lang={lang}
            theme={theme}
            onNavigate={handleNavigate}
            logoDestination={brandLogoTarget.view}
            onLogoClick={handleBrandLogoClick}
            onOpenLesson={handleOpenLesson}
            onToggleLang={handleToggleLang}
            onToggleTheme={handleToggleTheme}
          />
        </Suspense>
      )}

      {!simoMounted ? (
        desktopSimoFab
      ) : (
        <Suspense fallback={desktopSimoFab}>
          <AiGuideDrawer
            open={simoOpen}
            onClose={() => setSimoOpen(false)}
            onToggle={() => setSimoOpen((v) => !v)}
            hideFloatingFab={isCompactViewport}
            launcherRef={simoLauncherRef}
            activeView={effectiveSimoContext.activeView}
            pageTitle={effectiveSimoContext.pageTitle}
            lessonId={effectiveSimoContext.lessonId}
            subLessonTitle={effectiveSimoContext.subLessonTitle || null}
            lessonResources={effectiveSimoContext.lessonResources || null}
            workspaceComponent={effectiveSimoContext.workspaceComponent || null}
            stage={effectiveSimoContext.stage ?? 1}
            currentEvent={effectiveSimoContext.currentEvent || null}
            lastDiagnostics={effectiveSimoContext.lastDiagnostics || []}
            studentCode={effectiveSimoContext.studentCode || null}
            pageState={effectiveSimoContext.pageState || null}
            lang={lang}
            onHintUsed={() => setHintCount((h) => h + 1)}
            onLaunchFlyingDemo={handleLaunchFlyingDemo}
            unlimited={true}
            serverQuota={auth.quotas?.simo || null}
          />
        </Suspense>
      )}

      {chatFlyingActive && chatFlyingSteps.length > 0 && (
        <Suspense fallback={null}>
          <SimoTutorialGuide
            key={`chat-fly-${chatFlyingRunId}`}
            steps={chatFlyingSteps}
            active={chatFlyingActive}
            stepIndex={chatFlyingStep}
            onStepChange={setChatFlyingStep}
            onClose={() => setChatFlyingActive(false)}
            onFinish={() => setChatFlyingActive(false)}
            onReopen={() => {
              setChatFlyingStep(0);
              setChatFlyingRunId((id) => id + 1);
              setChatFlyingActive(true);
            }}
            lang={lang}
            paused={simoOpen}
            measureKey={`chat-fly-${chatFlyingRunId}-${chatFlyingStep}-${chatFlyingSteps.length}`}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
