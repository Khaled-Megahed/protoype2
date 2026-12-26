import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock,
  Cpu,
  Database,
  Flag,
  FlaskConical,
  GitBranch,
  Layers,
  Lock,
  Puzzle,
  Search,
  Shuffle,
  X,
  Zap,
} from 'lucide-react';
import { SUBJECT_CATALOG } from '../data/catalogData';
import { SimoOwl } from '../components/brand/SimoOwl';
import { SubjectSchematic } from '../components/brand/SubjectSchematic';
import { ProgressRing } from '../components/ui/ProgressRing';
import { TRACK_META, getTrackStats } from '../utils/trackProgress';
import { renderBidiText } from '../utils/bidiText';
import { normalizeSubjectId } from '../utils/urlRouter';

function formatLevel(level, isAr) {
  if (level === 'beginner') return isAr ? 'مبتدئ' : 'Beginner';
  if (level === 'intermediate') return isAr ? 'متوسط' : 'Intermediate';
  if (level === 'advanced') return isAr ? 'متقدم' : 'Advanced';
  return level;
}

const ICON_MAP = {
  'book-open': BookOpen,
  flag: Flag,
  layers: Layers,
  cpu: Cpu,
  memory: Database,
  puzzle: Puzzle,
  search: Search,
  shuffle: Shuffle,
  'git-branch': GitBranch,
  zap: Zap,
};

function computeSubjectTrackProgress(subj) {
  const official = subj.lessons.filter((l) => Boolean(TRACK_META[l.id]));
  if (official.length === 0) return null;
  let completedLessons = 0;
  let totalLessons = 0;
  let tracksDone = 0;
  for (const l of official) {
    const st = getTrackStats(l.id);
    completedLessons += st.completed;
    totalLessons += st.total;
    if (st.total > 0 && st.completed >= st.total) tracksDone += 1;
  }
  const pct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  return {
    completedLessons,
    totalLessons,
    tracksDone,
    totalTracks: official.length,
    pct,
  };
}

export function ExploreView({
  lang = 'ar',
  selectedSubjectId: controlledSubjectId = undefined,
  onSelectSubject = null,
  onSelectLessonToStudy,
  onOpenWorkspaceComponent,
}) {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [localSubjectId, setLocalSubjectId] = useState(() =>
    typeof window !== 'undefined'
      ? normalizeSubjectId(new URLSearchParams(window.location.search).get('subject'))
      : null
  );
  const selectedSubjectId =
    controlledSubjectId !== undefined ? controlledSubjectId : localSubjectId;
  const setSelectedSubjectId = (nextId) => {
    if (onSelectSubject) {
      onSelectSubject(nextId);
    } else {
      setLocalSubjectId(nextId);
    }
  };

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const normalizedSubjectId = normalizeSubjectId(selectedSubjectId) || selectedSubjectId;
  const selectedSubject = SUBJECT_CATALOG.find((s) => s.id === normalizedSubjectId) || null;

  // STEP 2: Subject Detail with Two-Column Hero + Sticky Progress Rail
  if (selectedSubject) {
    const totalTopics = selectedSubject.lessons.length;
    const primaryAvailableLesson = selectedSubject.lessons.find((l) => l.status === 'available');
    const availableStandalone = selectedSubject.lessons.filter(
      (l) => !TRACK_META[l.id] && l.status === 'available'
    );
    const subjProgress = computeSubjectTrackProgress(selectedSubject);

    return (
      <div className="exp-page">
        {/* Back Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn--sm btn--subtle"
            style={{ minHeight: 40 }}
            onClick={() => setSelectedSubjectId(null)}
          >
            <BackArrow size={15} />
            <span>{isAr ? 'العودة إلى المواد الدراسية' : 'Back to All Subjects'}</span>
          </button>

          <span className="badge badge--neutral">
            <bdi dir="ltr">{totalTopics}</bdi>{' '}
            {isAr ? 'موضوعات في هذه المادة' : 'Topics in Subject'}
          </span>
        </div>

        <div className="ref-two-col">
          <div className="ref-main">
            {/* Branded Subject Hero Banner */}
            <section className="ref-hero-banner">
              <div className="ref-hero-banner-body">
                <div className="ref-hero-badge-row">
                  <span className="ref-hero-pill">
                    {isAr ? 'موضوعات المادة' : 'Subject Path'}
                  </span>
                  {subjProgress ? (
                    <span className="ref-hero-pill">
                      <bdi dir="ltr">
                        {subjProgress.tracksDone} / {subjProgress.totalTracks}
                      </bdi>{' '}
                      {isAr ? 'مسار مكتمل' : 'Tracks Done'}
                    </span>
                  ) : availableStandalone.length > 0 ? (
                    <span className="ref-hero-pill">
                      <bdi dir="ltr">{availableStandalone.length}</bdi>{' '}
                      {isAr ? 'مختبر تفاعلي مستقل' : 'Standalone Lab'}
                    </span>
                  ) : (
                    <span className="ref-hero-pill">{isAr ? 'قريباً' : 'Upcoming'}</span>
                  )}
                </div>

                <h1 className="ref-hero-title">
                  {isAr ? selectedSubject.titleAr : selectedSubject.titleEn}
                </h1>
                <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6, opacity: 0.92, maxWidth: '58ch' }}>
                  {renderBidiText(isAr ? selectedSubject.summaryAr : selectedSubject.summaryEn)}
                </p>

                {primaryAvailableLesson && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button
                      type="button"
                      className="btn btn--sm btn--signal"
                      style={{ minHeight: 40 }}
                      onClick={() =>
                        onSelectLessonToStudy && onSelectLessonToStudy(primaryAvailableLesson.id)
                      }
                    >
                      <span>
                        {isAr
                          ? `ابدأ: ${primaryAvailableLesson.titleAr}`
                          : `Start: ${primaryAvailableLesson.titleEn}`}
                      </span>
                      <ArrowIcon size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div style={{ position: 'relative', zIndex: 1, flexShrink: 0 }}>
                <SimoOwl mood="idle" size={64} />
              </div>
            </section>

            {/* Structured Track Milestone List */}
            <div className="exp-track-list">
              {selectedSubject.lessons.map((lesson, idx) => {
                const TopicIcon = ICON_MAP[lesson.icon] || Layers;
                const isAvailable = lesson.status === 'available';
                const isWorkspace = lesson.status === 'workspace';
                const isInteractive = isAvailable || isWorkspace;
                const numLabel = String(idx + 1).padStart(2, '0');
                const trackStats = TRACK_META[lesson.id] ? getTrackStats(lesson.id) : null;
                const hasTrackProgress = Boolean(trackStats && trackStats.completed > 0);
                const pct =
                  trackStats && trackStats.total > 0
                    ? Math.round((trackStats.completed / trackStats.total) * 100)
                    : 0;

                const handleOpenTopic = () => {
                  if (isAvailable && onSelectLessonToStudy) {
                    onSelectLessonToStudy(lesson.id);
                  } else if (isWorkspace && onOpenWorkspaceComponent) {
                    onOpenWorkspaceComponent(lesson.id);
                  }
                };

                return (
                  <article
                    key={lesson.id}
                    className={`exp-track-card ${isInteractive ? 'is-interactive' : 'is-upcoming'}`}
                  >
                    <div className="exp-track-card-main">
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <span
                          className={`badge badge--mono ${
                            isAvailable ? 'badge--brand' : isWorkspace ? 'badge--predict' : ''
                          }`}
                        >
                          {numLabel}
                        </span>
                        <div className="roadmap-node-icon" style={{ width: 32, height: 32 }}>
                          <TopicIcon size={15} />
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <h2 style={{ margin: 0, fontSize: '1.02rem' }}>
                            {renderBidiText(isAr ? lesson.titleAr : lesson.titleEn)}
                          </h2>
                          {lesson.isIntro && (
                            <span className="badge badge--push">
                              {isAr ? 'مقدمة المسار' : 'Topic Intro'}
                            </span>
                          )}
                          <span className="badge badge--mono">
                            <Clock size={11} />
                            <span>
                              {lesson.durationMin} {isAr ? 'د' : 'm'}
                            </span>
                          </span>
                        </div>

                        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                          {renderBidiText(isAr ? lesson.summaryAr : lesson.summaryEn)}
                        </p>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="badge">{formatLevel(lesson.level, isAr)}</span>
                          {trackStats ? (
                            <span className={`badge badge--mono ${hasTrackProgress ? 'badge--push' : ''}`}>
                              <bdi dir="ltr">
                                {trackStats.completed} / {trackStats.total}
                              </bdi>
                            </span>
                          ) : isAvailable ? (
                            <span className="badge badge--neutral">
                              {isAr ? 'مختبر مستقل' : 'Standalone Lab'}
                            </span>
                          ) : null}
                        </div>

                        {trackStats && (
                          <div className="exp-progress-track" aria-hidden="true">
                            <div className="exp-progress-fill" style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="exp-track-card-actions">
                      {isAvailable && (
                        <button
                          type="button"
                          className="btn btn--sm btn--primary"
                          style={{ minHeight: 40 }}
                          onClick={handleOpenTopic}
                        >
                          <span>
                            {hasTrackProgress
                              ? isAr
                                ? 'متابعة'
                                : 'Continue'
                              : isAr
                              ? 'ابدأ الآن'
                              : 'Start Now'}
                          </span>
                          <ArrowIcon size={13} />
                        </button>
                      )}

                      {isWorkspace && (
                        <button
                          type="button"
                          className="btn btn--sm btn--signal"
                          style={{ minHeight: 40 }}
                          onClick={handleOpenTopic}
                        >
                          <span>{isAr ? 'افتح في المساحة الحرة' : 'Open Free Space'}</span>
                          <ArrowIcon size={13} />
                        </button>
                      )}

                      {!isInteractive && (
                        <span className="badge badge--default">
                          <Lock size={11} />
                          <span>{isAr ? 'قريباً' : 'Upcoming'}</span>
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Sticky Subject Side Rail */}
          <aside className="ref-rail">
            <div className="panel ref-rail-card">
              <div className="ref-rail-card-head">
                <h3 className="ref-rail-card-title">
                  {isAr ? 'تقدّم المادة' : 'Subject Progress'}
                </h3>
              </div>

              {subjProgress ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <ProgressRing
                    value={subjProgress.completedLessons}
                    max={Math.max(1, subjProgress.totalLessons)}
                    centerValue={`${subjProgress.pct}%`}
                    centerLabel={`${subjProgress.completedLessons}/${subjProgress.totalLessons}`}
                    ariaLabel={isAr ? 'تقدّم المسارات الرسمية' : 'Official tracks progress'}
                  />
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', textAlign: 'center' }}>
                    {isAr
                      ? `${subjProgress.tracksDone} من ${subjProgress.totalTracks} مسارات رسمية مكتملة.`
                      : `${subjProgress.tracksDone} of ${subjProgress.totalTracks} official tracks completed.`}
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
                  {availableStandalone.length > 0
                    ? isAr
                      ? 'تضم هذه المادة مختبراً تفاعلياً مستقلاً (CPU Scheduling) ولا تُحسب ضمن المسارات الرسمية الستة.'
                      : 'This subject hosts a standalone interactive lab (CPU Scheduling), separate from the 6 official tracks.'
                    : isAr
                    ? 'مسارات هذه المادة قيد الإعداد حالياً. يمكنك تصفح خطة المواضيع والعودة قريباً.'
                    : 'Tracks in this subject are upcoming. Preview the topic roadmap while they are prepared.'}
                </div>
              )}
            </div>

            {onOpenWorkspaceComponent && (
              <div className="panel ref-rail-card ref-rail-card--dashed">
                <h3 className="ref-rail-card-title">
                  <FlaskConical size={16} style={{ color: 'var(--brand-primary)' }} />
                  <span>{isAr ? 'جرّب بحرية' : 'Experiment Freely'}</span>
                </h3>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                  {isAr
                    ? 'افتح المساحة الحرة لتجربة الهياكل والخوارزميات بقيمك الخاصة خطوة بخطوة.'
                    : 'Launch the Free Visual Lab to test custom inputs and compare algorithms side by side.'}
                </p>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  style={{ minHeight: 40, width: '100%' }}
                  onClick={() => onOpenWorkspaceComponent('stack')}
                >
                  <span>{isAr ? 'افتح المساحة الحرة' : 'Open Visual Lab'}</span>
                  <ArrowIcon size={13} />
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>
    );
  }

  // STEP 1: Topics / Subjects Catalog
  const filtered = SUBJECT_CATALOG.filter((subj) => {
    if (category !== 'all' && subj.category !== category) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      subj.titleAr.toLowerCase().includes(q) ||
      subj.titleEn.toLowerCase().includes(q) ||
      subj.lessons.some(
        (l) =>
          l.titleAr.toLowerCase().includes(q) ||
          l.titleEn.toLowerCase().includes(q)
      )
    );
  });

  const totalOfficialTracks = Object.keys(TRACK_META).length;
  const totalOfficialLessons = Object.values(TRACK_META).reduce((sum, m) => sum + m.total, 0);

  return (
    <div className="exp-page">
      <div className="exp-header">
        <div>
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? 'استكشف الدروس' : 'Explore Topics'}</span>
          </span>
          <h1 style={{ margin: '4px 0 0', fontSize: '1.55rem' }}>
            {isAr
              ? 'اختر المادة الدراسية لفتح مسارها التفاعلي'
              : 'Choose a CS Subject to Open Its Learning Path'}
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
            {isAr
              ? 'دروس تفاعلية في هياكل البيانات، الخوارزميات، أنظمة التشغيل، والمعمارية.'
              : 'Interactive Computer Science tracks covering Data Structures, Algorithms, Operating Systems, and Computer Architecture.'}
          </p>
        </div>

        <div className="exp-hero-stats">
          <span className="badge badge--brand">
            <bdi dir="ltr">{totalOfficialTracks}</bdi> {isAr ? 'مسارات رسمية' : 'Official Tracks'}
          </span>
          <span className="badge badge--neutral">
            <bdi dir="ltr">{totalOfficialLessons}</bdi> {isAr ? 'درساً تفاعلياً' : 'Lessons'}
          </span>
        </div>
      </div>

      <div className="exp-filter-row">
        <div className="catalog-search-wrap">
          <Search size={15} />
          <input
            type="text"
            className="input-field catalog-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr ? 'ابحث عن هياكل البيانات، نظم التشغيل، Stack...' : 'Search Data Structures, OS, Stack...'
            }
          />
          {query && (
            <button
              type="button"
              className="catalog-search-clear"
              aria-label={isAr ? 'مسح البحث' : 'Clear search'}
              onClick={() => setQuery('')}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="ref-seg-tabs" role="tablist" aria-label={isAr ? 'تصنيف المواد' : 'Subject category'}>
          {[
            { id: 'all', ar: 'الكل', en: 'All' },
            { id: 'ds-algo', ar: 'الهياكل والخوارزميات', en: 'DSA' },
            { id: 'systems', ar: 'الأنظمة والعمارة', en: 'Systems' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              className={`ref-seg-tab ${category === cat.id ? 'is-active' : ''}`}
              onClick={() => setCategory(cat.id)}
            >
              <span className="ref-seg-tab-label">{isAr ? cat.ar : cat.en}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty-state" style={{ padding: '44px 20px' }}>
          <SimoOwl mood="idle" size={54} />
          <h4>{isAr ? 'لم نجد نتائج مطابقة' : 'No matching subjects found'}</h4>
          <p>
            {isAr
              ? 'جرّب كلمة بحث أخرى أو امسح الفلتر لعرض جميع المواد الدراسية.'
              : 'Try a different keyword or clear the filters to view all subjects.'}
          </p>
          <button
            type="button"
            className="btn btn--sm btn--primary"
            style={{ minHeight: 40 }}
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
          >
            {isAr ? 'مسح الفلتر' : 'Clear Filters'}
          </button>
        </div>
      ) : (
        <div className="exp-subject-grid">
          {filtered.map((subj) => {
            const isReady = subj.status === 'available';
            const subjProgress = computeSubjectTrackProgress(subj);

            return (
              <article key={subj.id} className="exp-subject-card card--interactive">
                <div className="subject-card-visual arabesque-stage">
                  <SubjectSchematic kind={subj.schematic} />
                  <span
                    className={`badge ${isReady ? 'badge--push' : 'badge--default'}`}
                    style={{ position: 'absolute', top: 10, insetInlineEnd: 10 }}
                  >
                    {isReady ? (isAr ? 'متاح للدراسة' : 'Ready') : isAr ? 'قريباً' : 'Soon'}
                  </span>
                </div>

                <div className="subject-card-body">
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.16rem' }}>
                      {isAr ? subj.titleAr : subj.titleEn}
                    </h2>
                    <p style={{ margin: '6px 0 0', fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                      {renderBidiText(isAr ? subj.summaryAr : subj.summaryEn)}
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {subj.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="badge badge--mono">
                        {tag}
                      </span>
                    ))}
                    <span className="badge badge--brand">
                      <Clock size={11} />
                      <span>
                        <bdi dir="ltr">{subj.lessons.length}</bdi>{' '}
                        {isAr ? 'مفاهيم' : 'Lessons'}
                      </span>
                    </span>
                  </div>

                  {subjProgress && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                        <span>{isAr ? 'تقدّمك في المسارات الرسمية' : 'Official tracks progress'}</span>
                        <span className="font-mono" dir="ltr">
                          {subjProgress.completedLessons}/{subjProgress.totalLessons} ({subjProgress.pct}%)
                        </span>
                      </div>
                      <div className="exp-progress-track" aria-hidden="true">
                        <div className="exp-progress-fill" style={{ width: `${subjProgress.pct}%` }} />
                      </div>
                    </div>
                  )}

                  <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                    <button
                      type="button"
                      className={`btn card-stretched-btn ${isReady ? 'btn--primary' : 'btn--subtle'}`}
                      style={{ minHeight: 42 }}
                      onClick={() => setSelectedSubjectId(subj.id)}
                    >
                      {!isReady && <Lock size={13} />}
                      <span>
                        {isReady
                          ? isAr
                            ? 'استكشف رحلة التعلم'
                            : 'Explore Learning Path'
                          : isAr
                          ? 'استعرض الخطة (قريباً)'
                          : 'Preview Roadmap (Soon)'}
                      </span>
                      <ArrowIcon size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
