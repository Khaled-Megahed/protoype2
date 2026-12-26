import { Suspense, lazy } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  Dumbbell,
  GitBranch,
  Lightbulb,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { SimoOwl } from '../components/brand/SimoOwl';
import { DisclosureAccordion } from '../components/ui/DisclosureAccordion';
import { ProgressRing } from '../components/ui/ProgressRing';
import {
  getOfficialTracksWithProgress,
  getStandaloneLabStatus,
} from '../data/officialTracks';
import { resolveMisconception } from '../data/misconceptionRegistry';
import { downloadLocalLearningExport } from '../utils/localDb';
import { CONSECUTIVE_REQUIRED_TO_RESOLVE, summarizeMistakes } from '../utils/mistakeTracker';
import { getAllTracksSummary } from '../utils/trackProgress';
import { renderBidiText } from '../utils/bidiText';

const CertificateCenterPanel = lazy(() =>
  import('../components/certificates/CertificateCenterPanel').then((m) => ({
    default: m.CertificateCenterPanel,
  }))
);

function MistakeRemediationCard({
  item,
  isAr,
  onOpenLesson,
  onPracticeMistake,
}) {
  const meta = resolveMisconception(item.code, item);
  const status = item.status || 'active';
  const isResolved = status === 'resolved';
  const isImproving = status === 'improving';
  const canReviewExact =
    (meta.mappingScope === 'exact' && Boolean(meta.trackId) && Boolean(meta.subLessonId)) ||
    (meta.mappingScope === 'track' && Boolean(meta.trackId));
  const canDrill = Boolean(onPracticeMistake && meta.practiceFamily);

  const boxClass = isResolved
    ? 'alert-box alert-box--success'
    : isImproving
    ? 'alert-box alert-box--info'
    : 'alert-box alert-box--warning';

  const statusLabel = isResolved
    ? isAr
      ? 'تم تجاوز الخطأ'
      : 'Mistake Resolved'
    : isImproving
    ? isAr
      ? `يتحسن (${item.consecutiveCorrect}/${CONSECUTIVE_REQUIRED_TO_RESOLVE})`
      : `Improving (${item.consecutiveCorrect}/${CONSECUTIVE_REQUIRED_TO_RESOLVE})`
    : isAr
    ? 'نشط — يحتاج مراجعة'
    : 'Active — Needs Review';

  const statusBadgeClass = isResolved
    ? 'badge--push'
    : isImproving
    ? 'badge--brand'
    : 'badge--pop';

  return (
    <div className={boxClass} style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, width: '100%' }}>
        {isResolved ? (
          <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2, color: 'var(--state-push)' }} />
        ) : isImproving ? (
          <TrendingUp size={16} style={{ flexShrink: 0, marginTop: 2, color: 'var(--brand-primary)' }} />
        ) : (
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <strong>{renderBidiText(isAr ? meta.titleAr : meta.titleEn)}</strong>
            <span className={`badge ${statusBadgeClass}`}>{statusLabel}</span>
            <span className="badge badge--mono">
              <bdi dir="ltr">{item.count || 1}×</bdi>
            </span>
            <span className="badge badge--mono">{item.code}</span>
          </div>

          <div style={{ fontSize: '0.82rem', marginTop: 5, lineHeight: 1.6 }}>
            {renderBidiText(isAr ? meta.detailAr : meta.detailEn)}
          </div>

          {!isResolved && (
            <div style={{ fontSize: '0.78rem', marginTop: 4, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
              <strong>{isAr ? 'التوصية:' : 'Next step:'}</strong>{' '}
              {renderBidiText(isAr ? meta.remediationAr : meta.remediationEn)}
            </div>
          )}

          {meta.mappingScope === 'unresolved' && (
            <div style={{ fontSize: '0.74rem', marginTop: 4, color: 'var(--ink-muted)' }}>
              {isAr
                ? 'هذا الرمز غير مرتبط بعد بدرس محدد داخل الخريطة.'
                : 'This diagnostic code is not yet mapped to a specific lesson.'}
            </div>
          )}
        </div>
      </div>

      {(canReviewExact || canDrill) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingInlineStart: 25 }}>
          {canReviewExact && (
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 40 }}
              onClick={() => onOpenLesson?.(meta.trackId, meta.subLessonId || null)}
            >
              <BookOpen size={13} />
              <span>{isAr ? 'راجع الدرس' : 'Review Lesson'}</span>
            </button>
          )}
          {canDrill && !isResolved && (
            <button
              type="button"
              className="btn btn--sm btn--primary"
              style={{ minHeight: 40 }}
              onClick={() => onPracticeMistake(item.code)}
            >
              <Dumbbell size={13} />
              <span>{isAr ? 'تدرّب على هذا الخطأ' : 'Drill This Bug'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const MASTERY_TOPIC_LABELS = [
  { id: 'stack-trace', ar: 'المكدس (Stack)', en: 'Stack Traces' },
  { id: 'queue-trace', ar: 'الطابور (Queue)', en: 'Queue Traces' },
  { id: 'linear-search-trace', ar: 'البحث الخطي', en: 'Linear Search' },
  { id: 'binary-search-trace', ar: 'البحث الثنائي', en: 'Binary Search' },
  { id: 'memory-address', ar: 'الذاكرة والالتفاف الدائري', en: 'RAM & Circular Buffer' },
  { id: 'complexity', ar: 'التعقيد الزمني Big-O', en: 'Big-O & Cases' },
];

export function ProgressView({
  lang = 'ar',
  initialTab = 'overview',
  onTabChange = null,
  onOpenVerify = null,
  onOpenProfileSettings = null,
  profileIdentity = null,
  predictionsCorrect = 0,
  predictionsTotal = 0,
  hintCount = 0,
  diagnosedMistakes = [],
  cpuVisited = false,
  practiceSummary = null,
  onClearMistakes = null,
  onOpenLesson,
  onOpenPractice = null,
  onPracticeMistake = null,
}) {
  const isAr = lang === 'ar';
  const learnerName = profileIdentity?.displayName || (isAr ? 'متعلّم' : 'Learner');
  const activeTab = initialTab === 'certificates' ? 'certificates' : 'overview';
  const summary = getAllTracksSummary();
  const tracks = getOfficialTracksWithProgress(summary);
  const completedTracksCount = tracks.filter((t) => t.pct === 100).length;
  const cpuLab = getStandaloneLabStatus(
    'cpu-scheduling',
    cpuVisited ? ['cpu-scheduling'] : []
  );
  const mistakeSummary = summarizeMistakes(diagnosedMistakes);
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const accuracy =
    predictionsTotal > 0 ? Math.round((predictionsCorrect / predictionsTotal) * 100) : 0;
  const overallPct =
    summary.totalLessons > 0
      ? Math.round((summary.totalCompleted / summary.totalLessons) * 100)
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Tactile Section Tabs */}
      <div
        className="ref-seg-tabs"
        role="tablist"
        aria-label={isAr ? 'أقسام التقدّم' : 'Progress sections'}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          className={`ref-seg-tab ${activeTab === 'overview' ? 'is-active' : ''}`}
          onClick={() => onTabChange?.('overview')}
        >
          <span className="ref-seg-tab-label">
            <TrendingUp size={16} />
            <span>{isAr ? 'التقدّم والأخطاء' : 'Learning Progress'}</span>
          </span>
          <span className="ref-seg-tab-sub">
            {isAr ? `${summary.totalCompleted} / ${summary.totalLessons} درساً مكتمل` : `${summary.totalCompleted} / ${summary.totalLessons} lessons`}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'certificates'}
          className={`ref-seg-tab ${activeTab === 'certificates' ? 'is-active' : ''}`}
          onClick={() => onTabChange?.('certificates')}
        >
          <span className="ref-seg-tab-label">
            <Award size={16} />
            <span>{isAr ? 'مركز الشهادات والتقييمات' : 'Certificates & Assessments'}</span>
          </span>
          <span className="ref-seg-tab-sub">
            {isAr ? 'التقييمات الرسمية وإصدار PDF' : 'Capstones & verifiable PDFs'}
          </span>
        </button>
      </div>

      {activeTab === 'certificates' ? (
        <Suspense
          fallback={
            <div className="panel" style={{ padding: 16, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
              {isAr ? 'جاري تحميل مركز الشهادات...' : 'Loading Certificate Center...'}
            </div>
          }
        >
          <CertificateCenterPanel
            lang={lang}
            onOpenVerify={onOpenVerify}
            onOpenProfileSettings={onOpenProfileSettings}
          />
        </Suspense>
      ) : (
        <div className="ref-two-col">
          {/* Main Column */}
          <div className="ref-main">
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <span className="section-kicker">
                  <span className="diamond-bullet" />
                  <span>{isAr ? 'تقدّمي وتشخيص الأخطاء' : 'Progress & Mistake Diagnosis'}</span>
                </span>
                <h1 style={{ margin: '4px 0 0', fontSize: '1.48rem' }}>
                  {isAr ? 'ملخص الفهم والمراجعة' : 'Learning Summary & Review'}
                </h1>
              </div>

              <span className="badge badge--brand" style={{ minHeight: 34, paddingInline: 12 }}>
                <bdi dir="ltr">{summary.totalCompleted} / {summary.totalLessons}</bdi>{' '}
                {isAr ? 'درساً مكتمل' : 'lessons'}
              </span>
            </div>

            {/* Stable 4-Tile KPI Strip */}
            <div className="panel" style={{ overflow: 'hidden' }}>
              <div
                className="kpi-strip"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(155px, 100%), 1fr))' }}
              >
                <div className="kpi-tile" style={{ boxShadow: 'none', border: 'none', padding: 6, flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                  <div className="kpi-tile-meta">
                    <div className="kpi-tile-icon is-push">
                      <CheckCircle2 size={17} />
                    </div>
                    <span className="kpi-tile-label">
                      {isAr ? 'الدروس المكتملة' : 'Completed Lessons'}
                    </span>
                  </div>
                  <span className="kpi-tile-value" dir="ltr">
                    {summary.totalCompleted} / {summary.totalLessons}
                  </span>
                </div>

                <div className="kpi-tile" style={{ boxShadow: 'none', border: 'none', padding: 6, flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                  <div className="kpi-tile-meta">
                    <div className="kpi-tile-icon">
                      <Target size={17} />
                    </div>
                    <span className="kpi-tile-label">
                      {isAr ? 'دقة توقّعات الدروس' : 'Lesson Predictions'}
                    </span>
                  </div>
                  <span className="kpi-tile-value" dir="ltr">
                    {predictionsTotal > 0 ? `${accuracy}%` : '—'}
                  </span>
                </div>

                <div className="kpi-tile" style={{ boxShadow: 'none', border: 'none', padding: 6, flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                  <div className="kpi-tile-meta">
                    <div className="kpi-tile-icon is-push">
                      <Dumbbell size={17} />
                    </div>
                    <span className="kpi-tile-label">
                      {isAr ? 'دقة التدريب الحر' : 'Practice Accuracy'}
                    </span>
                  </div>
                  <span className="kpi-tile-value" dir="ltr">
                    {practiceSummary && practiceSummary.totalAnswered > 0
                      ? `${practiceSummary.accuracyPct}%`
                      : '—'}
                  </span>
                </div>

                <div className="kpi-tile" style={{ boxShadow: 'none', border: 'none', padding: 6, flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                  <div className="kpi-tile-meta">
                    <div className="kpi-tile-icon is-signal">
                      <Lightbulb size={17} />
                    </div>
                    <span className="kpi-tile-label">
                      {isAr ? 'التلميحات المستخدمة' : 'Hints Used'}
                    </span>
                  </div>
                  <span className="kpi-tile-value" dir="ltr">
                    {hintCount}
                  </span>
                </div>
              </div>
              <div className="track-progress-bar" style={{ borderRadius: 0, height: 5 }}>
                <div
                  className={`track-progress-fill ${overallPct === 100 ? 'is-done' : ''}`}
                  style={{ width: `${overallPct}%`, borderRadius: 0 }}
                />
              </div>
            </div>

            {/* Soft-Tinted Local Storage & Export Banner (Ref 05 Pattern) */}
            <section
              className="alert-box alert-box--info"
              style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
            >
              <div style={{ fontSize: '0.82rem', flex: '1 1 240px' }}>
                <strong>{isAr ? `حفظ التقدّم • ${learnerName}:` : `Saved Progress • ${learnerName}:`}</strong>{' '}
                {isAr
                  ? 'يُحفظ تقدّمك في الدروس والتدريبات على هذا الجهاز ويمكنك تصدير نسخة احتياطية منه في أي وقت.'
                  : 'Your lesson and practice progress is saved on this device, and you can export a backup copy anytime.'}
              </div>
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                style={{ minHeight: 40 }}
                onClick={() => downloadLocalLearningExport()}
              >
                <Download size={14} />
                <span>{isAr ? 'تصدير JSON' : 'Export JSON'}</span>
              </button>
            </section>

            {/* Official 6-Track Milestone Progress List (Sole Canonical Owner) */}
            <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
                  {isAr ? 'المسارات الرسمية الستة وجسر المعرفة' : '6 Official Tracks & Knowledge Bridge'}
                </h2>
                <span className="badge badge--brand">
                  <bdi dir="ltr">{overallPct}%</bdi>{' '}
                  {isAr ? `إجمالي (${summary.totalCompleted}/${summary.totalLessons})` : `Overall (${summary.totalCompleted}/${summary.totalLessons})`}
                </span>
              </div>

              <div className="ref-milestone-list">
                {tracks.map((track) => {
                  const isDone = track.pct === 100;
                  const isInProgress = track.pct > 0 && track.pct < 100;
                  return (
                    <div key={track.id} className={`ref-milestone-row ${isDone ? 'is-done' : ''}`}>
                      <div className="ref-milestone-icon" aria-hidden="true">
                        {isDone ? <CheckCircle2 size={18} /> : <BookOpen size={17} />}
                      </div>

                      <div className="ref-milestone-body">
                        <div className="ref-milestone-title-row">
                          <strong style={{ fontSize: '0.94rem' }}>
                            {renderBidiText(isAr ? track.titleAr : track.titleEn)}
                          </strong>
                          <span
                            className={`badge ${
                              isDone ? 'badge--push' : isInProgress ? 'badge--brand' : 'badge--neutral'
                            }`}
                          >
                            <bdi dir="ltr">{track.pct}%</bdi>
                          </span>
                        </div>

                        <div className="ref-badge-progress-wrap">
                          <div className="ref-slim-bar">
                            <div
                              className={`ref-slim-bar-fill ${isDone ? 'is-done' : ''}`}
                              style={{ width: `${track.pct}%` }}
                            />
                          </div>
                          <span className="ref-ratio">
                            {track.completed}/{track.total}
                          </span>
                        </div>

                        <span className="ref-milestone-meta">
                          <GitBranch size={12} />
                          <span>{renderBidiText(isAr ? track.bridgeAr : track.bridgeEn)}</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        className={`btn btn--sm ${isDone ? 'btn--subtle' : 'btn--primary'}`}
                        style={{ minHeight: 40 }}
                        onClick={() => onOpenLesson(track.id)}
                      >
                        {isDone ? (isAr ? 'مراجعة' : 'Review') : isInProgress ? (isAr ? 'متابعة' : 'Continue') : (isAr ? 'ابدأ' : 'Start')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Concept Mastery Milestone Rows */}
            <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
                    {isAr ? 'إتقان المفاهيم (أدلة مستقلة)' : 'Concept Mastery (Distinct Evidence)'}
                  </h2>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                    {isAr
                      ? 'يتطلب إتقان المفهوم: 4 أسئلة مختلفة صحيحة على الأقل عبر مستويَي صعوبة بدقة 80%+.'
                      : 'Mastery requires ≥ 4 distinct correct questions across ≥ 2 difficulty levels at ≥ 80% accuracy.'}
                  </div>
                </div>
                <span className="badge badge--brand">
                  <bdi dir="ltr">
                    {practiceSummary?.masteredConceptsCount || 0} / {practiceSummary?.totalConceptsCount || 6}
                  </bdi>{' '}
                  {isAr ? 'مُتقَن' : 'Mastered'}
                </span>
              </div>

              <div className="ref-milestone-list">
                {MASTERY_TOPIC_LABELS.map((topic) => {
                  const ev = practiceSummary?.conceptMastery?.[topic.id] || {
                    status: 'not-started',
                    isMastered: false,
                    distinctCorrect: 0,
                    distinctAttempted: 0,
                    accuracyPct: 0,
                    difficultiesCorrect: [],
                  };
                  const statusText = ev.isMastered
                    ? isAr
                      ? 'مُتقَن'
                      : 'Mastered'
                    : ev.status === 'developing'
                    ? isAr
                      ? 'يتطوّر'
                      : 'Developing'
                    : ev.status === 'practicing'
                    ? isAr
                      ? 'قيد التدريب'
                      : 'Practicing'
                    : isAr
                    ? 'لم يبدأ'
                    : 'Not Started';
                  const badgeCls = ev.isMastered
                    ? 'badge--push'
                    : ev.status === 'developing'
                    ? 'badge--brand'
                    : 'badge--neutral';
                  const progressPct = Math.min(100, Math.round((ev.distinctCorrect / 4) * 100));

                  return (
                    <div key={topic.id} className={`ref-milestone-row ${ev.isMastered ? 'is-done' : ''}`}>
                      <div className="ref-milestone-icon" aria-hidden="true">
                        <Target size={17} />
                      </div>
                      <div className="ref-milestone-body">
                        <div className="ref-milestone-title-row">
                          <strong style={{ fontSize: '0.92rem' }}>{isAr ? topic.ar : topic.en}</strong>
                          <span className={`badge ${badgeCls}`}>{statusText}</span>
                        </div>
                        <div className="ref-badge-progress-wrap">
                          <div className="ref-slim-bar">
                            <div
                              className={`ref-slim-bar-fill ${ev.isMastered ? 'is-done' : ''}`}
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <span className="ref-ratio">
                            {ev.distinctCorrect}/4 Q · {ev.difficultiesCorrect.length}/2 lvl
                            {ev.distinctAttempted > 0 ? ` · ${ev.accuracyPct}%` : ''}
                          </span>
                        </div>
                      </div>
                      {onOpenPractice && (
                        <button
                          type="button"
                          className="btn btn--sm btn--subtle"
                          style={{ minHeight: 40 }}
                          onClick={() => onOpenPractice({ topic: topic.id, mode: 'guided' })}
                        >
                          {isAr ? 'تدرّب' : 'Practice'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Diagnosed Mistake Remediation Log (Resolved inside DisclosureAccordion) */}
            <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.04rem' }}>
                    {isAr ? 'سجل الأخطاء وخطط العلاج' : 'Diagnosed Mistakes & Remediation'}
                  </h2>
                  {mistakeSummary.unresolvedCount > 0 && (
                    <span className="badge badge--pop">
                      <bdi dir="ltr">{mistakeSummary.unresolvedCount}</bdi>{' '}
                      {isAr ? 'نشط' : 'Active'}
                    </span>
                  )}
                  {mistakeSummary.resolvedCount > 0 && (
                    <span className="badge badge--push">
                      <bdi dir="ltr">{mistakeSummary.resolvedCount}</bdi>{' '}
                      {isAr ? 'تم تجاوزه' : 'Resolved'}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {mistakeSummary.total > 0 && onClearMistakes && (
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      style={{ minHeight: 38 }}
                      onClick={onClearMistakes}
                    >
                      <Trash2 size={13} />
                      <span>{isAr ? 'مسح السجل' : 'Clear Log'}</span>
                    </button>
                  )}
                  <span className="badge badge--mono">{mistakeSummary.total}</span>
                </div>
              </div>

              {mistakeSummary.total === 0 ? (
                <div className="empty-state">
                  <SimoOwl mood="verified" size={46} />
                  <h4>{isAr ? 'لا توجد أخطاء مسجلة بعد' : 'No mistakes logged yet'}</h4>
                  <p>
                    {isAr
                      ? 'ستظهر هنا أي أخطاء توقّع أو برمجة أو تدريب مع ربط مباشر بالدرس وتدريب مستهدف.'
                      : 'Any prediction, coding, or practice mistakes will appear here with direct lesson links and targeted drills.'}
                  </p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <button type="button" className="btn btn--sm btn--primary" style={{ minHeight: 40 }} onClick={() => onOpenLesson('stack')}>
                      <span>{isAr ? 'افتح درس المكدس' : 'Open Stack Lesson'}</span>
                      <ArrowIcon size={13} />
                    </button>
                    {onOpenPractice && (
                      <button
                        type="button"
                        className="btn btn--sm btn--subtle"
                        style={{ minHeight: 40 }}
                        onClick={() => onOpenPractice({ topic: 'all', mode: 'guided' })}
                      >
                        <Dumbbell size={13} />
                        <span>{isAr ? 'جرّب التدريب التفاعلي' : 'Try Practice Mode'}</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {mistakeSummary.activeItems.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <strong style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                        {isAr ? 'يحتاج مراجعة وتدريب مستهدف' : 'Needs Review & Targeted Drill'}
                      </strong>
                      <div className="mistakes-grid">
                        {mistakeSummary.activeItems.map((item) => (
                          <MistakeRemediationCard
                            key={item.code}
                            item={item}
                            isAr={isAr}
                            onOpenLesson={onOpenLesson}
                            onPracticeMistake={onPracticeMistake}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {mistakeSummary.resolvedItems.length > 0 && (
                    <DisclosureAccordion
                      title={isAr ? 'أخطاء تم تجاوزها' : 'Resolved Mistakes'}
                      subtitle={
                        isAr
                          ? 'تجاوز الخطأ يعني الإجابة عن سؤالَين مختلفَين بشكل صحيح؛ أما إتقان المفهوم فيُقاس أعلاه.'
                          : 'Resolving a mistake reflects 2 distinct correct answers; full Concept Mastery is tracked above.'
                      }
                      badge={
                        <span className="badge badge--push">
                          <bdi dir="ltr">{mistakeSummary.resolvedItems.length}</bdi>
                        </span>
                      }
                    >
                      <div className="mistakes-grid">
                        {mistakeSummary.resolvedItems.map((item) => (
                          <MistakeRemediationCard
                            key={item.code}
                            item={item}
                            isAr={isAr}
                            onOpenLesson={onOpenLesson}
                            onPracticeMistake={onPracticeMistake}
                          />
                        ))}
                      </div>
                    </DisclosureAccordion>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Sticky Side Rail */}
          <aside className="ref-rail" aria-label={isAr ? 'ملخص الإنجاز' : 'Progress snapshot'}>
            <div className="panel ref-rail-card">
              <h3 className="ref-rail-card-title">
                <TrendingUp size={15} style={{ color: 'var(--brand-primary)' }} />
                <span>{isAr ? 'الإنجاز الكلّي للمنهج' : 'Overall Curriculum'}</span>
              </h3>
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
                    <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'مسارات مكتملة' : 'Tracks'}</span>
                    <span className="ref-donut-count">{completedTracksCount}/6</span>
                  </div>
                  <div className="ref-donut-row">
                    <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'مفاهيم متقنة' : 'Mastered'}</span>
                    <span className="ref-donut-count">
                      {practiceSummary?.masteredConceptsCount || 0}/{practiceSummary?.totalConceptsCount || 6}
                    </span>
                  </div>
                  <div className="ref-donut-row">
                    <span style={{ color: 'var(--ink-secondary)' }}>{isAr ? 'أخطاء نشطة' : 'Active'}</span>
                    <span className="ref-donut-count">{mistakeSummary.unresolvedCount}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Standalone Interactive Lab Card (Excluded from 62 lessons) */}
            <div className="panel ref-rail-card ref-rail-card--dashed">
              <div className="ref-rail-card-head">
                <h3 className="ref-rail-card-title">
                  <Cpu size={15} style={{ color: 'var(--brand-primary)' }} />
                  <span>{isAr ? 'مختبر تفاعلي مستقل' : 'Standalone Lab'}</span>
                </h3>
                <span className="badge badge--neutral" style={{ fontSize: '0.68rem' }}>
                  {isAr ? cpuLab.statusAr : cpuLab.statusEn}
                </span>
              </div>
              <strong style={{ fontSize: '0.88rem' }}>
                {renderBidiText(isAr ? cpuLab.titleAr : cpuLab.titleEn)}
              </strong>
              <span className="badge badge--mono" style={{ alignSelf: 'flex-start', fontSize: '0.68rem' }}>
                {isAr ? `بدون نسبة إكمال • خارج ${summary.totalLessons} درساً` : `No Completion % • Outside ${summary.totalLessons}`}
              </span>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                {isAr
                  ? 'محاكاة حرة لخوارزميات FCFS وRound Robin؛ زيارتها لا تمنح نسبة إكمال لدرس رسمي.'
                  : 'Open-ended FCFS & Round Robin simulator; visiting does not grant official course completion.'}
              </p>
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                style={{ minHeight: 40, width: '100%' }}
                onClick={() => onOpenLesson(cpuLab.id)}
              >
                {isAr ? 'افتح المختبر' : 'Open Lab'}
              </button>
            </div>

            {/* Weak-Spot Quick Action */}
            {onOpenPractice && (
              <div className="panel ref-rail-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <SimoOwl mood={mistakeSummary.unresolvedCount > 0 ? 'thinking' : 'verified'} size={42} />
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: '0.88rem', display: 'block' }}>
                      {mistakeSummary.unresolvedCount > 0
                        ? isAr
                          ? 'جاهز لتقوية نقاط ضعفك؟'
                          : 'Ready to drill weak spots?'
                        : isAr
                        ? 'ابدأ جلسة تدريب'
                        : 'Start a Practice Session'}
                    </strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                      {mistakeSummary.unresolvedCount > 0
                        ? isAr
                          ? `${mistakeSummary.unresolvedCount} أخطاء نشطة تنتظر المراجعة.`
                          : `${mistakeSummary.unresolvedCount} active mistakes to drill.`
                        : isAr
                        ? 'اختبر فهمك بأسئلة تفاعلية فورية.'
                        : 'Test your understanding with interactive drills.'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn--primary"
                  style={{ minHeight: 42, width: '100%' }}
                  onClick={() =>
                    onOpenPractice({
                      topic: mistakeSummary.unresolvedCount > 0 ? 'weak' : 'all',
                      mode: 'guided',
                    })
                  }
                >
                  <Dumbbell size={15} />
                  <span>
                    {mistakeSummary.unresolvedCount > 0
                      ? isAr
                        ? `تدرّب على نقاط الضعف (${mistakeSummary.unresolvedCount})`
                        : `Practice Weak Spots (${mistakeSummary.unresolvedCount})`
                      : isAr
                      ? 'ابدأ جلسة تدريب'
                      : 'Start Practice'}
                  </span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
