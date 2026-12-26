import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Lock,
  Search,
  ShieldCheck,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { ArenaProblemWorkspace } from '../components/arena/ArenaProblemWorkspace';
import { ARENA_TOPICS, getArenaTopicLabel } from '../components/arena/arenaTopics';
import { DifficultySignal } from '../components/ui/DifficultySignal';
import { DisclosureAccordion } from '../components/ui/DisclosureAccordion';
import { ProgressRing } from '../components/ui/ProgressRing';

const ArenaRankingPanel = lazy(() =>
  import('../components/arena/ArenaRankingPanel').then((m) => ({ default: m.ArenaRankingPanel }))
);

function formatSlugTitle(slug) {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function ArenaView({
  lang = 'ar',
  theme = 'light',
  initialProblemSlug = null,
  initialTab = 'challenges',
  initialRankingScope = 'global',
  initialRankingTopic = 'all',
  profileIdentity = null,
  onOpenAuth = null,
  onOpenProfileTab = null,
  onTabChange = null,
  onProblemChange,
  onOpenLesson,
}) {
  const isAr = lang === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;
  const RowChevron = isAr ? ChevronLeft : ChevronRight;
  const activeTab = initialProblemSlug ? 'challenges' : initialTab || 'challenges';
  const [problems, setProblems] = useState([]);
  const [allProblems, setAllProblems] = useState([]);
  const [totalPublished, setTotalPublished] = useState(12);
  const [roadmap, setRoadmap] = useState({ gated: [], deferred: [] });
  const [submissions, setSubmissions] = useState([]);
  const [arenaStats, setArenaStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('All');
  const [topic, setTopic] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [loadedProblem, setLoadedProblem] = useState(null);
  const [problemError, setProblemError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const isUnfiltered = difficulty === 'All' && topic === 'all' && !query.trim();
    const params = new URLSearchParams();
    if (difficulty !== 'All') params.set('difficulty', difficulty);
    if (topic !== 'all') params.set('topic', topic);
    if (query.trim()) params.set('q', query.trim());

    fetch(`/api/arena/problems?${params.toString()}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) {
          const rows = Array.isArray(d?.problems) ? d.problems : [];
          setProblems(rows);
          if (isUnfiltered) setAllProblems(rows);
          if (typeof d?.totalPublished === 'number') setTotalPublished(d.totalPublished);
          if (d?.roadmap && typeof d.roadmap === 'object') {
            setRoadmap({
              gated: Array.isArray(d.roadmap.gated) ? d.roadmap.gated : [],
              deferred: Array.isArray(d.roadmap.deferred) ? d.roadmap.deferred : [],
            });
          }
          setError('');
        }
      })
      .catch(() => {
        if (!cancelled) setError(isAr ? 'تعذّر تحميل قائمة التحديات.' : 'Failed to load Arena problems.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [difficulty, topic, query, isAr]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/arena/submissions', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) {
          if (Array.isArray(d?.submissions)) setSubmissions(d.submissions);
          if (d?.stats && typeof d.stats === 'object') setArenaStats(d.stats);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!initialProblemSlug) return undefined;
    if (loadedProblem?.slug === initialProblemSlug) return undefined;
    let cancelled = false;
    fetch(`/api/arena/problem?slug=${encodeURIComponent(initialProblemSlug)}`, {
      credentials: 'include',
    })
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (cancelled) return;
        if (r.ok && d?.problem) {
          setLoadedProblem(d.problem);
          setProblemError('');
        } else {
          setProblemError(
            d?.error?.message ||
              (isAr ? 'تعذّر العثور على هذا التحدي.' : 'Challenge not found.')
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProblemError(isAr ? 'تعذّر تحميل تفاصيل التحدي.' : 'Failed to load challenge details.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialProblemSlug, loadedProblem?.slug, isAr]);

  const statusBySlug = useMemo(() => {
    const map = { ...(arenaStats?.statusBySlug || {}) };
    for (const s of submissions) {
      const slug = s?.problemSlug;
      if (!slug) continue;
      if (s.verdict === 'AC') {
        map[slug] = 'solved';
      } else if (map[slug] !== 'solved') {
        map[slug] = 'attempted';
      }
    }
    return map;
  }, [arenaStats, submissions]);

  const effectiveTotalPublished =
    typeof arenaStats?.totalEligible === 'number' && arenaStats.totalEligible > 0
      ? arenaStats.totalEligible
      : totalPublished;

  const solvedCount = useMemo(
    () =>
      typeof arenaStats?.solvedCount === 'number'
        ? arenaStats.solvedCount
        : Object.values(statusBySlug).filter((st) => st === 'solved').length,
    [arenaStats, statusBySlug]
  );

  const catalogSource = allProblems.length > 0 ? allProblems : problems;

  const difficultyCounts = useMemo(() => {
    const counts = {
      Easy: { total: 0, solved: 0 },
      Medium: { total: 0, solved: 0 },
      Hard: { total: 0, solved: 0 },
    };
    for (const p of catalogSource) {
      const key = counts[p.difficulty] ? p.difficulty : 'Easy';
      counts[key].total += 1;
      if (statusBySlug[p.slug] === 'solved') counts[key].solved += 1;
    }
    return counts;
  }, [catalogSource, statusBySlug]);

  const topicStats = useMemo(() => {
    const activeTopics = ARENA_TOPICS.filter((t) => t.id !== 'all');
    return activeTopics
      .map((t) => {
        const matches = catalogSource.filter((p) => (p.topics || []).includes(t.id));
        const solved = matches.filter((p) => statusBySlug[p.slug] === 'solved').length;
        return { ...t, total: matches.length, solved };
      })
      .filter((t) => t.total > 0);
  }, [catalogSource, statusBySlug]);

  const spotlightQueue = useMemo(() => {
    const unsolved = catalogSource.filter((p) => statusBySlug[p.slug] !== 'solved');
    const pool = unsolved.length > 0 ? unsolved : catalogSource;
    return pool.slice(0, 3);
  }, [catalogSource, statusBySlug]);

  const safeSpotlightIdx =
    spotlightQueue.length > 0 ? spotlightIdx % spotlightQueue.length : 0;
  const spotlightProblem = spotlightQueue[safeSpotlightIdx] || null;

  const visibleProblems = useMemo(() => {
    if (statusFilter === 'all') return problems;
    return problems.filter((p) => {
      const st = statusBySlug[p.slug] || 'unsolved';
      return st === statusFilter;
    });
  }, [problems, statusFilter, statusBySlug]);

  const hasActiveFilters =
    query.trim().length > 0 || difficulty !== 'All' || topic !== 'all' || statusFilter !== 'all';

  const clearFilters = () => {
    setQuery('');
    setDifficulty('All');
    setTopic('all');
    setStatusFilter('all');
  };

  const activeProblem =
    initialProblemSlug && loadedProblem?.slug === initialProblemSlug ? loadedProblem : null;

  const handleOpenProblem = (p) => {
    setLoadedProblem(p);
    setProblemError('');
    onProblemChange?.(p.slug);
  };

  const handleBack = () => {
    setProblemError('');
    onProblemChange?.(null);
  };

  const handleSubmissionRecorded = (sub, nextStats = null) => {
    if (nextStats && typeof nextStats === 'object') {
      setArenaStats(nextStats);
    }
    if (!sub) return;
    setSubmissions((prev) => {
      if (prev.some((item) => item.id === sub.id)) return prev;
      return [sub, ...prev];
    });
  };

  if (initialProblemSlug && !activeProblem) {
    return (
      <section style={{ padding: '12px 0', minWidth: 0 }}>
        {problemError ? (
          <div className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="alert-box alert-box--error" style={{ fontSize: '0.86rem' }}>
              {problemError}
            </div>
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 40, alignSelf: 'flex-start' }}
              onClick={handleBack}
            >
              {isAr ? 'العودة إلى ساحة التحديات' : 'Back to Arena Catalog'}
            </button>
          </div>
        ) : (
          <div className="panel" style={{ padding: 18, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
            {isAr ? 'جاري تحميل التحدي...' : 'Loading challenge...'}
          </div>
        )}
      </section>
    );
  }

  if (activeProblem) {
    return (
      <section style={{ padding: '6px 0', minWidth: 0 }}>
        <ArenaProblemWorkspace
          key={activeProblem.slug}
          problem={activeProblem}
          lang={lang}
          theme={theme}
          onOpenAuth={onOpenAuth}
          onOpenLesson={onOpenLesson}
          onBack={handleBack}
          onSubmissionRecorded={handleSubmissionRecorded}
        />
      </section>
    );
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '6px 0', minWidth: 0 }}>
      {/* Unified Compact Header + Single-Line Section Switcher */}
      <div className="arena-top-bar">
        <div className="arena-top-title">
          <h1 style={{ margin: 0, fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Code2 size={20} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
            <span>{isAr ? 'ساحة التحديات' : 'SIMULAR Arena'}</span>
          </h1>
          <span className="badge badge--neutral" style={{ fontSize: '0.74rem' }}>
            <bdi dir="ltr">
              {solvedCount} / {effectiveTotalPublished}
            </bdi>{' '}
            {isAr ? 'محلول' : 'solved'}
          </span>
        </div>

        <div
          className="ref-seg-tabs arena-nav-tabs"
          role="tablist"
          aria-label={isAr ? 'أقسام ساحة التحديات' : 'Arena sections'}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'challenges'}
            className={`ref-seg-tab ${activeTab === 'challenges' ? 'is-active' : ''}`}
            onClick={() => onTabChange?.('challenges')}
          >
            <span className="ref-seg-tab-label">
              <Code2 size={15} />
              <span>{isAr ? 'التحديات' : 'Problems'}</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ranking'}
            className={`ref-seg-tab ${activeTab === 'ranking' ? 'is-active' : ''}`}
            onClick={() => onTabChange?.('ranking', initialRankingScope, initialRankingTopic)}
          >
            <span className="ref-seg-tab-label">
              <Trophy size={15} />
              <span>{isAr ? 'التصنيف' : 'Ranking'}</span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            className={`ref-seg-tab ${activeTab === 'profile' ? 'is-active' : ''}`}
            onClick={() => onTabChange?.('profile')}
          >
            <span className="ref-seg-tab-label">
              <User size={15} />
              <span>{isAr ? 'ملفي' : 'Profile'}</span>
            </span>
          </button>
        </div>
      </div>

      {activeTab === 'ranking' || activeTab === 'profile' ? (
        <Suspense
          fallback={
            <div className="panel" style={{ padding: 16, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'جاري تحميل التصنيف...' : 'Loading ranking...'}
            </div>
          }
        >
          <ArenaRankingPanel
            key={activeTab}
            mode={activeTab}
            lang={lang}
            profileIdentity={profileIdentity}
            onOpenAuth={onOpenAuth}
            onOpenProfileTab={onOpenProfileTab}
            initialScope={initialRankingScope}
            initialTopic={initialRankingTopic}
            onScopeChange={(sc, tp) => onTabChange?.('ranking', sc, tp)}
          />
        </Suspense>
      ) : (
        <div className="ref-two-col">
          {/* Main Column */}
          <div className="ref-main">
            {/* Compact Single-Row Recommended Challenge Strip */}
            {spotlightProblem && (
              <div className="panel ref-spotlight-card arena-next-strip">
                <div className="arena-next-info">
                  <div className="arena-next-kicker">
                    <span className="diamond-bullet" />
                    <span>{isAr ? 'التالي المقترح' : 'Up Next'}</span>
                    <DifficultySignal difficulty={spotlightProblem.difficulty} lang={lang} />
                    {(spotlightProblem.topics || []).slice(0, 1).map((tid) => (
                      <span key={tid} className="badge badge--neutral" style={{ fontSize: '0.7rem' }}>
                        {getArenaTopicLabel(tid, isAr)}
                      </span>
                    ))}
                  </div>
                  <strong className="arena-next-title">
                    {isAr ? spotlightProblem.titleAr : spotlightProblem.titleEn}
                  </strong>
                </div>

                <div className="arena-next-actions">
                  {spotlightQueue.length > 1 && (
                    <div className="arena-next-pager" aria-label={isAr ? 'تبديل التحدي المقترح' : 'Cycle recommended challenge'}>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost btn--icon"
                        style={{ minWidth: 34, minHeight: 38 }}
                        aria-label={isAr ? 'التحدي السابق' : 'Previous recommendation'}
                        onClick={() =>
                          setSpotlightIdx((i) => (i - 1 + spotlightQueue.length) % spotlightQueue.length)
                        }
                      >
                        <PrevIcon size={15} />
                      </button>
                      <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }} dir="ltr">
                        {safeSpotlightIdx + 1}/{spotlightQueue.length}
                      </span>
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost btn--icon"
                        style={{ minWidth: 34, minHeight: 38 }}
                        aria-label={isAr ? 'التحدي التالي' : 'Next recommendation'}
                        onClick={() => setSpotlightIdx((i) => (i + 1) % spotlightQueue.length)}
                      >
                        <NextIcon size={15} />
                      </button>
                    </div>
                  )}

                  {(spotlightProblem.prerequisiteLessonIds || []).slice(0, 1).map((lessonId) => (
                    <button
                      key={lessonId}
                      type="button"
                      className="btn btn--sm btn--subtle"
                      style={{ minHeight: 40 }}
                      onClick={() => onOpenLesson?.(lessonId)}
                    >
                      <BookOpen size={14} />
                      <span>{isAr ? 'الدرس' : 'Lesson'}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    style={{ minHeight: 40 }}
                    onClick={() => handleOpenProblem(spotlightProblem)}
                  >
                    <span>{isAr ? 'ابدأ التحدي' : 'Start'}</span>
                    <ArrowIcon size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* Streamlined Single-Row Filter Bar */}
            <div className="ref-filter-bar arena-filter-bar">
              <div className="ref-filter-search">
                <Search size={15} className="ref-filter-search-icon" />
                <input
                  type="search"
                  className="input-field"
                  style={{ minHeight: 40, paddingInlineStart: 34, width: '100%' }}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث عن تحدٍ...' : 'Search problems...'}
                  aria-label={isAr ? 'بحث في التحديات' : 'Search challenges'}
                />
              </div>

              <select
                className="input-field"
                style={{ minHeight: 40, width: 'auto' }}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                aria-label={isAr ? 'تصفية حسب الصعوبة' : 'Filter by difficulty'}
              >
                <option value="All">{isAr ? 'كل الصعوبات' : 'All Levels'}</option>
                <option value="Easy">{isAr ? 'سهل' : 'Easy'}</option>
                <option value="Medium">{isAr ? 'متوسط' : 'Medium'}</option>
                <option value="Hard">{isAr ? 'صعب' : 'Hard'}</option>
              </select>

              <select
                className="input-field"
                style={{ minHeight: 40, width: 'auto' }}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                aria-label={isAr ? 'تصفية حسب الموضوع' : 'Filter by topic'}
              >
                {ARENA_TOPICS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {isAr ? t.ar : t.en}
                  </option>
                ))}
              </select>

              <select
                className="input-field"
                style={{ minHeight: 40, width: 'auto' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={isAr ? 'تصفية حسب الحالة' : 'Filter by status'}
              >
                <option value="all">{isAr ? 'كل الحالات' : 'All Status'}</option>
                <option value="solved">{isAr ? 'محلول' : 'Solved'}</option>
                <option value="attempted">{isAr ? 'قيد المحاولة' : 'Attempted'}</option>
                <option value="unsolved">{isAr ? 'لم يبدأ' : 'Unsolved'}</option>
              </select>

              <span className="arena-result-count" dir="ltr">
                {visibleProblems.length}/{effectiveTotalPublished}
              </span>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  style={{ minHeight: 40 }}
                  onClick={clearFilters}
                >
                  <X size={13} />
                  <span>{isAr ? 'مسح' : 'Clear'}</span>
                </button>
              )}
            </div>

            {error && <div className="alert-box alert-box--error">{error}</div>}
            {loading && (
              <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                {isAr ? 'جاري تحميل التحديات...' : 'Loading challenges...'}
              </p>
            )}

            {!loading && visibleProblems.length === 0 && (
              <div className="panel" style={{ padding: 18, textAlign: 'center', fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                {difficulty === 'Hard'
                  ? isAr
                    ? 'لا توجد تحديات بمستوى صعب (Hard) متاحة حالياً. تتوفر حالياً تحديات المستويَين السهل والمتوسط، وستُضاف التحديات المتقدمة لاحقاً.'
                    : 'No Hard challenges are available yet. Easy and Medium challenges are currently open, with advanced challenges coming later.'
                  : isAr
                  ? 'لا توجد تحديات مطابقة لبحثك.'
                  : 'No problems match your filters.'}
              </div>
            )}

            {/* Clean 4-Column Problem Table (Responsive Card Rows <= 640px) */}
            {!loading && visibleProblems.length > 0 && (
              <div className="ref-problem-table-wrap">
                <table className="ref-problem-table">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: 64 }}>#</th>
                      <th scope="col">{isAr ? 'التحدي' : 'Problem'}</th>
                      <th scope="col" style={{ width: 120 }}>{isAr ? 'الصعوبة' : 'Difficulty'}</th>
                      <th scope="col" style={{ width: 112 }}>{isAr ? 'الإجراء' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleProblems.map((p, idx) => {
                      const status = statusBySlug[p.slug];
                      return (
                        <tr key={p.id}>
                          <td className="ref-problem-num">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              {status === 'solved' ? (
                                <CheckCircle2
                                  size={14}
                                  style={{ color: 'var(--state-push)', flexShrink: 0 }}
                                  aria-label={isAr ? 'محلول' : 'Solved'}
                                />
                              ) : status === 'attempted' ? (
                                <Clock
                                  size={14}
                                  style={{ color: 'var(--accent-signal)', flexShrink: 0 }}
                                  aria-label={isAr ? 'محاولة' : 'Attempted'}
                                />
                              ) : (
                                <span className="arena-status-dot" aria-hidden="true" />
                              )}
                              <bdi dir="ltr">{idx + 1}</bdi>
                            </span>
                          </td>
                          <td className="ref-cell-title">
                            <button
                              type="button"
                              className="ref-problem-title-btn"
                              onClick={() => handleOpenProblem(p)}
                            >
                              <strong style={{ fontSize: '0.9rem' }}>
                                {isAr ? p.titleAr : p.titleEn}
                              </strong>
                              <span className="arena-row-topics">
                                {(p.topics || []).slice(0, 2).map((t) => (
                                  <span key={t} className="arena-topic-chip">
                                    {getArenaTopicLabel(t, isAr)}
                                  </span>
                                ))}
                              </span>
                            </button>
                          </td>
                          <td>
                            <DifficultySignal difficulty={p.difficulty} lang={lang} />
                          </td>
                          <td className="ref-cell-action">
                            <button
                              type="button"
                              className={`btn btn--sm ${status === 'solved' ? 'btn--subtle' : 'btn--primary'}`}
                              style={{ minHeight: 38 }}
                              onClick={() => handleOpenProblem(p)}
                            >
                              <span>{status === 'solved' ? (isAr ? 'مراجعة' : 'Review') : (isAr ? 'حل' : 'Solve')}</span>
                              <RowChevron size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Collapsible Gated & Deferred Roadmap Disclosure */}
            {(roadmap.gated.length > 0 || roadmap.deferred.length > 0) && (
              <DisclosureAccordion
                title={isAr ? 'تحديات قادمة' : 'Upcoming Challenges'}
                subtitle={
                  isAr
                    ? `${roadmap.gated.length} قيد الإعداد للمسارات الحالية • ${roadmap.deferred.length} للمسارات المتقدمة القادمة`
                    : `${roadmap.gated.length} planned for current tracks • ${roadmap.deferred.length} planned for upcoming advanced tracks`
                }
                badge={
                  <span className="badge badge--neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Lock size={11} />
                    <bdi dir="ltr">{roadmap.gated.length + roadmap.deferred.length}</bdi>
                  </span>
                }
              >
                {roadmap.gated.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <strong style={{ fontSize: '0.82rem' }}>
                      {isAr ? 'تحديات قيد الإعداد للمسارات الحالية:' : 'Planned for current tracks:'}
                    </strong>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {roadmap.gated.map((item) => {
                        const slug = item.slug || item;
                        return (
                          <span key={slug} className="badge badge--neutral" dir="ltr">
                            {formatSlugTitle(slug)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
                {roadmap.deferred.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <strong style={{ fontSize: '0.82rem' }}>
                      {isAr ? 'تحديات للمسارات المتقدمة القادمة:' : 'Planned for upcoming advanced tracks:'}
                    </strong>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {roadmap.deferred.map((item) => {
                        const slug = item.slug || item;
                        return (
                          <span key={slug} className="badge badge--neutral" dir="ltr">
                            {formatSlugTitle(slug)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </DisclosureAccordion>
            )}

            {/* Quiet Trust / Originality Line */}
            <div className="arena-trust-line">
              <ShieldCheck size={14} style={{ color: 'var(--state-push)', flexShrink: 0 }} />
              <span>
                {isAr
                  ? 'تحديات أصلية من إعداد سيميولار — تُقيَّم الحلول تلقائياً على اختبارات مخفية.'
                  : 'Original SIMULAR challenges — submissions are automatically evaluated against hidden test cases.'}
              </span>
            </div>
          </div>

          {/* Focused Non-Redundant Side Rail */}
          <aside className="ref-rail" aria-label={isAr ? 'ملخص الساحة' : 'Arena summary'}>
            <div className="panel ref-rail-card">
              <div className="ref-rail-card-head">
                <h3 className="ref-rail-card-title">
                  <span>{isAr ? 'التقدّم في الساحة' : 'Arena Progress'}</span>
                </h3>
              </div>

              <div className="ref-donut-layout">
                <ProgressRing
                  value={solvedCount}
                  max={effectiveTotalPublished}
                  size={104}
                  strokeWidth={9}
                  centerValue={`${solvedCount}/${effectiveTotalPublished}`}
                  centerLabel={isAr ? 'محلول' : 'Solved'}
                  tone="push"
                  ariaLabel={isAr ? `تم حل ${solvedCount} من ${effectiveTotalPublished}` : `${solvedCount} of ${effectiveTotalPublished} solved`}
                />
                <div className="ref-donut-breakdown">
                  <div className="ref-donut-row">
                    <DifficultySignal difficulty="Easy" lang={lang} />
                    <span className="ref-donut-count">
                      {difficultyCounts.Easy.solved}/{difficultyCounts.Easy.total}
                    </span>
                  </div>
                  <div className="ref-donut-row">
                    <DifficultySignal difficulty="Medium" lang={lang} />
                    <span className="ref-donut-count">
                      {difficultyCounts.Medium.solved}/{difficultyCounts.Medium.total}
                    </span>
                  </div>
                  {difficultyCounts.Hard.total > 0 && (
                    <div className="ref-donut-row">
                      <DifficultySignal difficulty="Hard" lang={lang} />
                      <span className="ref-donut-count">
                        {difficultyCounts.Hard.solved}/{difficultyCounts.Hard.total}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {topicStats.length > 0 && (
              <div className="panel ref-rail-card">
                <div className="ref-rail-card-head">
                  <h3 className="ref-rail-card-title">
                    <span>{isAr ? 'حسب الموضوع' : 'By Topic'}</span>
                  </h3>
                  {topic !== 'all' && (
                    <button
                      type="button"
                      className="ref-rail-link"
                      onClick={() => setTopic('all')}
                    >
                      {isAr ? 'الكل' : 'All'}
                    </button>
                  )}
                </div>
                <div className="arena-topic-rail-list">
                  {topicStats.map((t) => {
                    const active = topic === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`arena-topic-rail-btn ${active ? 'is-active' : ''}`}
                        aria-pressed={active}
                        onClick={() => setTopic((cur) => (cur === t.id ? 'all' : t.id))}
                      >
                        <span>{isAr ? t.ar : t.en}</span>
                        <span className="ref-donut-count">
                          {t.solved}/{t.total}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
