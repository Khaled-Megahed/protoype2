import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Cpu,
  Dumbbell,
  FlaskConical,
  Target,
  TrendingUp,
} from 'lucide-react';
import { SimoOwl } from '../components/brand/SimoOwl';
import { ProgressRing } from '../components/ui/ProgressRing';
import {
  getOfficialTracksWithProgress,
  getStandaloneLabStatus,
} from '../data/officialTracks';
import { TRACK_META, getAllTracksSummary, getTrackStats } from '../utils/trackProgress';

export function StudentHomeView({
  lang = 'ar',
  activeLessonId = 'stack',
  predictionsCorrect = 0,
  predictionsTotal = 0,
  savedLabsCount = 0,
  activeMistakesCount = 0,
  profileIdentity = null,
  cpuVisited = false,
  onOpenLesson,
  onOpenPractice = null,
  onNavigate,
}) {
  const isAr = lang === 'ar';
  const learnerName = profileIdentity?.displayName || (isAr ? 'متعلّم' : 'Learner');
  const summary = getAllTracksSummary();
  const isActiveStandalone = activeLessonId === 'cpu-scheduling';
  const activeStats =
    !isActiveStandalone && TRACK_META[activeLessonId]
      ? getTrackStats(activeLessonId)
      : summary.stack;
  const officialTracks = getOfficialTracksWithProgress(summary);
  const nextTrack =
    officialTracks.find((t) => t.state === 'in-progress') ||
    officialTracks.find((t) => t.state === 'not-started') ||
    officialTracks[0];
  const cpuLab = getStandaloneLabStatus(
    'cpu-scheduling',
    cpuVisited ? ['cpu-scheduling'] : []
  );

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const accuracyPct =
    predictionsTotal > 0
      ? Math.round((predictionsCorrect / predictionsTotal) * 100)
      : 0;
  const overallPct =
    summary.totalLessons > 0
      ? Math.round((summary.totalCompleted / summary.totalLessons) * 100)
      : 0;

  const activeTitle =
    activeLessonId === 'ds-intro'
      ? isAr
        ? 'مقدمة في هياكل البيانات'
        : 'Introduction to Data Structures'
      : activeLessonId === 'algo-intro'
      ? isAr
        ? 'مقدمة في الخوارزميات'
        : 'Introduction to Algorithms'
      : activeLessonId === 'cpu-scheduling'
      ? isAr
        ? 'جدولة المعالج: FCFS و Round Robin'
        : 'CPU Scheduling: FCFS & Round Robin'
      : activeLessonId === 'linear-search'
      ? isAr
        ? 'البحث الخطي (Linear Search)'
        : 'Linear Search (O(n))'
      : activeLessonId === 'binary-search'
      ? isAr
        ? 'البحث الثنائي (Binary Search)'
        : 'Binary Search (O(log n))'
      : activeLessonId === 'queue'
      ? isAr
        ? 'الطابور (Queue — FIFO) وتحدي البطاطا الساخنة'
        : 'Queue (FIFO) & Hot Potato Challenge'
      : isAr
      ? 'فهم المكدس (Stack & LIFO) وتحدي الأقواس'
      : 'Understanding the Stack (LIFO) & Balanced Brackets';

  return (
    <div className="ref-two-col">
      {/* Main Column */}
      <div className="ref-main">
        <div>
          <span className="section-kicker">
            <span className="diamond-bullet" />
            <span>{isAr ? `مرحباً بعودتك • ${learnerName}` : `Welcome back, ${learnerName}`}</span>
          </span>
          <h1 style={{ margin: '4px 0 0', fontSize: '1.48rem' }}>
            {isAr
              ? 'أكمل رحلتك التفاعلية أو افتح مساراً جديداً'
              : 'Continue your interactive track or start a new lesson'}
          </h1>
        </div>

        {/* Bold SIMULAR Featured Active Track Hero Banner */}
        <section className="ref-hero-banner">
          <div className="ref-hero-banner-body">
            <div className="ref-hero-badge-row">
              <span className="ref-hero-pill">
                {isActiveStandalone
                  ? isAr
                    ? 'مختبر تفاعلي مستقل'
                    : 'Standalone Interactive Lab'
                  : isAr
                  ? 'الدرس النشط الآن'
                  : 'Active Track'}
              </span>
              {isActiveStandalone ? (
                <span className="ref-hero-pill">
                  {isAr ? cpuLab.statusAr : cpuLab.statusEn}
                </span>
              ) : (
                <span className="ref-hero-pill" dir="ltr">
                  {activeStats.completed} / {activeStats.total} • {activeStats.pct}%
                </span>
              )}
            </div>

            <h2 className="ref-hero-title">{activeTitle}</h2>
            <p className="ref-hero-desc">
              {isAr
                ? 'تابع الشرح التفاعلي، اختبر توقّعاتك، ونفّذ كود بايثون متزامناً مع تمثيل الذاكرة خطوة بخطوة.'
                : 'Continue through theory, predictions, and synchronized Python execution with live memory visualization.'}
            </p>

            {!isActiveStandalone && (
              <div className="ref-hero-progress">
                <div className="ref-hero-progress-fill" style={{ width: `${activeStats.pct}%` }} />
              </div>
            )}

            <div className="ref-hero-actions">
              <button
                type="button"
                className="ref-hero-cta"
                onClick={() => onOpenLesson(activeLessonId)}
              >
                <span>{isAr ? 'متابعة المختبر' : 'Resume Lab'}</span>
                <ArrowIcon size={16} />
              </button>
              {onOpenPractice && (
                <button
                  type="button"
                  className="ref-hero-secondary"
                  onClick={() =>
                    onOpenPractice({
                      topic: activeMistakesCount > 0 ? 'weak' : 'all',
                      mode: 'guided',
                    })
                  }
                >
                  <Dumbbell size={15} />
                  <span>
                    {activeMistakesCount > 0
                      ? isAr
                        ? `راجع نقاط الضعف (${activeMistakesCount})`
                        : `Review Weak Spots (${activeMistakesCount})`
                      : isAr
                      ? 'تدرّب الآن'
                      : 'Practice'}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="ref-hero-secondary"
                onClick={() => onNavigate('workspace')}
              >
                <FlaskConical size={15} />
                <span>{isAr ? 'المساحة الحرة' : 'Free Space'}</span>
              </button>
            </div>
          </div>

          <div className="ref-hero-mascot" aria-hidden="true">
            <SimoOwl mood="idle" size={64} />
          </div>
        </section>

        {/* Next Recommended Actions (Preserves Phase B anti-duplication — no 6-track grid here) */}
        <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: '1.08rem' }}>
                {isAr ? 'الخطوة التالية المقترحة' : 'Recommended Next Steps'}
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'اختر مسارك القادم أو انتقل مباشرة إلى التحديات العملية.'
                  : 'Pick your next learning track or jump straight into coding challenges.'}
              </p>
            </div>

            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 40 }}
              onClick={() => onNavigate('explore')}
            >
              <span>{isAr ? 'استكشف الدروس' : 'Explore Catalog'}</span>
              <ArrowIcon size={14} />
            </button>
          </div>

          <div className="tracks-card-grid">
            {nextTrack && (
              <div className="track-card">
                <div className="track-card-head">
                  <h3 className="track-card-title">
                    {isAr ? nextTrack.shortAr : nextTrack.shortEn}
                  </h3>
                  <span className="badge badge--brand">
                    <bdi dir="ltr">{nextTrack.completed} / {nextTrack.total}</bdi>
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                  {isAr ? 'المسار الرسمي التالي المقترح لك.' : 'Next recommended official curriculum track.'}
                </p>
                <div className="track-card-foot">
                  <span className="badge badge--mono"><bdi dir="ltr">{nextTrack.pct}%</bdi></span>
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    style={{ minHeight: 40 }}
                    onClick={() => onOpenLesson(nextTrack.id)}
                  >
                    <span>{nextTrack.state === 'in-progress' ? (isAr ? 'تابع المسار' : 'Continue') : (isAr ? 'ابدأ المسار' : 'Start')}</span>
                    <ArrowIcon size={13} />
                  </button>
                </div>
              </div>
            )}

            <div className="track-card">
              <div className="track-card-head">
                <h3 className="track-card-title">
                  {isAr ? 'ساحة التحديات (Arena)' : 'SIMULAR Arena'}
                </h3>
                <span className="badge badge--mono">{isAr ? 'تحديات عملية' : 'Challenges'}</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                {isAr
                  ? 'طبّق مفاهيم المكدس والطابور والبحث في مسائل برمجية بمستويَي Easy وMedium.'
                  : 'Apply Stack, Queue, and Search concepts in Easy & Medium coding problems.'}
              </p>
              <div className="track-card-foot">
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  {isAr ? 'تقييم تلقائي فوري' : 'Auto-graded'}
                </span>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  style={{ minHeight: 40 }}
                  onClick={() => onNavigate('arena')}
                >
                  <span>{isAr ? 'افتح الساحة' : 'Open Arena'}</span>
                  <ArrowIcon size={13} />
                </button>
              </div>
            </div>

            <div className="track-card">
              <div className="track-card-head">
                <h3 className="track-card-title">
                  {isAr ? cpuLab.titleAr : cpuLab.titleEn}
                </h3>
                <span className="badge badge--neutral">
                  {isAr ? 'مختبر مستقل' : 'Standalone'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                {isAr
                  ? `محاكاة تفاعلية لجدولة المعالج (خارج إجمالي ${summary.totalLessons} درساً رسمياً).`
                  : `Interactive CPU scheduling simulator (outside the ${summary.totalLessons} official lessons).`}
              </p>
              <div className="track-card-foot">
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Cpu size={12} />
                  <span>{isAr ? cpuLab.statusAr : cpuLab.statusEn}</span>
                </span>
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  style={{ minHeight: 40 }}
                  onClick={() => onOpenLesson(cpuLab.id)}
                >
                  <span>{isAr ? 'افتح المختبر' : 'Open Lab'}</span>
                  <ArrowIcon size={13} />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Sticky Side Rail */}
      <aside className="ref-rail" aria-label={isAr ? 'ملخص تقدّمك' : 'Progress snapshot'}>
        <div className="panel ref-rail-card">
          <div className="ref-rail-card-head">
            <h3 className="ref-rail-card-title">
              <TrendingUp size={15} style={{ color: 'var(--brand-primary)' }} />
              <span>{isAr ? 'التقدّم الإجمالي' : 'Overall Progress'}</span>
            </h3>
            <button
              type="button"
              className="ref-rail-link"
              onClick={() => onNavigate('progress')}
            >
              {isAr ? 'التفاصيل' : 'Details'}
            </button>
          </div>

          <div className="ref-donut-layout">
            <ProgressRing
              value={summary.totalCompleted}
              max={summary.totalLessons}
              size={104}
              strokeWidth={9}
              centerValue={`${overallPct}%`}
              centerLabel={isAr ? 'مكتمل' : 'Done'}
              tone={overallPct >= 100 ? 'push' : 'brand'}
            />
            <div className="ref-donut-breakdown">
              <div className="ref-donut-row">
                <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'الدروس' : 'Lessons'}</span>
                <span className="ref-donut-count">
                  {summary.totalCompleted}/{summary.totalLessons}
                </span>
              </div>
              <div className="ref-donut-row">
                <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'دقة التوقّع' : 'Accuracy'}</span>
                <span className="ref-donut-count">
                  {predictionsTotal > 0 ? `${accuracyPct}%` : '—'}
                </span>
              </div>
              <div className="ref-donut-row">
                <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'محفوظة' : 'Saved'}</span>
                <span className="ref-donut-count">{savedLabsCount}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="panel ref-rail-card">
          <h3 className="ref-rail-card-title">
            <CheckCircle2 size={15} style={{ color: 'var(--state-push)' }} />
            <span>{isAr ? 'وصول سريع' : 'Quick Access'}</span>
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 42, justifyContent: 'flex-start' }}
              onClick={() => onNavigate?.('workspace')}
            >
              <FlaskConical size={15} />
              <span>{isAr ? 'المساحة الحرة' : 'Free Space'}</span>
            </button>
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 42, justifyContent: 'flex-start' }}
              onClick={() => onNavigate?.('arena')}
            >
              <Target size={15} />
              <span>{isAr ? 'ساحة التحديات (Arena)' : 'SIMULAR Arena'}</span>
            </button>
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 42, justifyContent: 'flex-start' }}
              onClick={() => onNavigate?.('progress')}
            >
              <BookmarkCheck size={15} />
              <span>{isAr ? 'تفاصيل المسارات والأخطاء' : 'Full Progress & Mistakes'}</span>
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
