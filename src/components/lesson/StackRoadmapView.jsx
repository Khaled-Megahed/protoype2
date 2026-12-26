import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Box,
  Bug,
  CheckCircle2,
  Code2,
  Compass,
  Cpu,
  Database,
  Eraser,
  Eye,
  GitBranch,
  HardDriveDownload,
  Layers,
  Lightbulb,
  Play,
  Repeat,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trophy,
  Zap,
} from 'lucide-react';
import { SimoOwl } from '../brand/SimoOwl';
import { renderBidiText } from '../../utils/bidiText';

const ICON_MAP = {
  layers: Layers,
  repeat: Repeat,
  refresh: Repeat,
  'arrow-down': ArrowDown,
  plus: ArrowDown,
  'arrow-up': ArrowUp,
  minus: ArrowUp,
  eye: Eye,
  'shield-alert': ShieldAlert,
  warning: ShieldAlert,
  database: Database,
  memory: Database,
  'hard-drive-download': HardDriveDownload,
  eraser: Eraser,
  broom: Eraser,
  activity: Activity,
  sliders: Activity,
  cpu: Cpu,
  box: Box,
  'book-open': BookOpen,
  bug: Bug,
  search: Search,
  zap: Zap,
  'git-branch': GitBranch,
  'shield-check': ShieldCheck,
  code: Code2,
  compass: Compass,
  trophy: Trophy,
};

const COL_X_5 = [100, 300, 500, 700, 900];
const COL_X_4 = [140, 380, 620, 860];
const COL_X_3 = [180, 500, 820];
const ROW_Y = [70, 330, 590];
const SVG_VIEW_WIDTH = 1030;
const SVG_VIEW_MIN_X = -15;
const SVG_VIEW_HEIGHT = 830;

function getSerpentineStation(idx, isAr, colsPerRow = 5) {
  const row = Math.floor(idx / colsPerRow);
  const colInRow = idx % colsPerRow;
  const reverse = isAr ? row % 2 === 0 : row % 2 === 1;
  const col = reverse ? colsPerRow - 1 - colInRow : colInRow;
  const colX = colsPerRow === 3 ? COL_X_3 : colsPerRow === 4 ? COL_X_4 : COL_X_5;
  return { x: colX[col], y: ROW_Y[row], row, col };
}

function buildSerpentinePath(points) {
  if (!points.length) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev.y === curr.y) {
      d += ` L ${curr.x} ${curr.y}`;
    } else {
      const turnDir = prev.x >= 500 ? 1 : -1;
      const offset = 82;
      d += ` C ${prev.x + turnDir * offset} ${prev.y}, ${curr.x + turnDir * offset} ${curr.y}, ${curr.x} ${curr.y}`;
    }
  }
  return d;
}

/**
 * Seamless 15-station serpentine winding road map + toggleable list view + progress sidebar.
 * Intentionally hides internal stage headings/badges from the learner.
 */
export function StackRoadmapView({
  lessons = [],
  heroTitleAr = 'المكدس (Stack) — فكرة واحدة في كل درس',
  heroTitleEn = 'Stack — One Concept Per Lesson',
  heroDescAr = '15 درساً تفاعلياً: يرشدك سيمو خطوة بخطوة فوق المحاكي لتفهم وتجرّب بنفسك.',
  heroDescEn = '15 interactive lessons: Simo flies beside every visualizer to guide you step-by-step.',
  tipAr = 'افتح أي درس وسأنتقل معك بجانب المحاكي لأشرح كل جزء خطوة بخطوة!',
  tipEn = 'Open any lesson and I will glide right beside the visualizer to guide you step-by-step!',
  completedSubLessons,
  showConceptList,
  onToggleConceptList,
  onOpenSubLesson,
  onStartTour,
  guideActive = false,
  onResetProgress,
  onOpenPractice = null,
  lang = 'ar',
}) {
  const isAr = lang === 'ar';
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  const totalLessons = lessons.length;
  const completedCount = completedSubLessons.size;
  const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
  const xpPoints = completedCount * 40;
  const firstIncompleteIdx = lessons.findIndex((s) => !completedSubLessons.has(s.id));
  const activeIdx = firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0;

  const colsPerRow =
    totalLessons === 6 ? 3 : totalLessons === 8 || totalLessons === 12 ? 4 : 5;
  const rowCount = Math.max(1, Math.ceil(totalLessons / colsPerRow));
  const svgViewHeight = rowCount === 2 ? 570 : SVG_VIEW_HEIGHT;
  const stationPts = lessons.map((_, i) => getSerpentineStation(i, isAr, colsPerRow));
  const fullRoadD = buildSerpentinePath(stationPts);
  const activeRoadPts = stationPts.slice(0, Math.max(2, activeIdx + 1));
  const activeRoadD = buildSerpentinePath(activeRoadPts);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPct / 100) * circumference;

  return (
    <div className="topic-path-layout">
      <div className="topic-path-main">
        <div className="topic-path-hero">
          <div>
            <span className="badge badge--brand" style={{ marginBottom: 8 }}>
              {isAr ? 'رحلة تعلّمك في' : 'Your Learning Journey in'}
            </span>
            <h1 style={{ margin: 0, fontSize: '1.7rem' }}>
              {renderBidiText(isAr ? heroTitleAr : heroTitleEn)}
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              {renderBidiText(isAr ? heroDescAr : heroDescEn)}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {completedCount > 0 && completedCount < totalLessons && (
                <button
                  type="button"
                  className="btn btn--sm btn--primary"
                  style={{ minHeight: 40, borderRadius: 10 }}
                  onClick={() => onOpenSubLesson(lessons[activeIdx].id)}
                >
                  <Play size={13} />
                  <span>
                    {isAr
                      ? `متابعة: الدرس ${lessons[activeIdx].num}`
                      : `Resume Lesson ${lessons[activeIdx].num}`}
                  </span>
                </button>
              )}
              {onOpenPractice && (
                <button
                  type="button"
                  className="btn btn--sm btn--subtle"
                  style={{ minHeight: 40, borderRadius: 10 }}
                  onClick={() => onOpenPractice()}
                >
                  <Zap size={13} />
                  <span>{isAr ? 'تدرّب على هذا المسار' : 'Practice This Track'}</span>
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            className="simo-speech-wrap"
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              textAlign: 'start',
            }}
            onClick={onStartTour}
            title={isAr ? 'اضغط لبدء جولة سيمو' : 'Click to start Simo’s tour'}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <SimoOwl mood="idle" size={60} />
              <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                {isAr ? 'سيمو' : 'simo'}
              </span>
            </div>
            <div className="simo-speech-bubble">
              {isAr
                ? 'اضغط هنا لآخذك في جولة سريعة على الصفحة — أو ابدأ مباشرة من الدرس 01!'
                : 'Click me for a quick guided tour of the page — or jump straight into Lesson 01!'}
            </div>
          </button>
        </div>

        {!showConceptList ? (
          <div className="roadmap-stage arabesque-stage serpentine-stage">
            <div
              className={`serpentine-canvas ${rowCount === 2 ? 'serpentine-canvas--2row' : ''}`}
              dir="ltr"
            >
              <svg
                className="serpentine-svg"
                viewBox={`${SVG_VIEW_MIN_X} 0 ${SVG_VIEW_WIDTH} ${svgViewHeight}`}
                fill="none"
                preserveAspectRatio="xMidYMin meet"
                aria-hidden="true"
              >
                <path
                  d={fullRoadD}
                  stroke="rgba(0, 0, 0, 0.12)"
                  strokeWidth="32"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  transform="translate(0, 5)"
                />
                <path
                  d={fullRoadD}
                  stroke="var(--border-default)"
                  strokeWidth="28"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={fullRoadD}
                  stroke="var(--bg-inset)"
                  strokeWidth="20"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={fullRoadD}
                  stroke="var(--border-strong)"
                  strokeWidth="2"
                  strokeDasharray="9 9"
                  strokeLinecap="round"
                />
                {activeRoadD && (
                  <path
                    d={activeRoadD}
                    stroke="var(--brand-primary)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.78"
                  />
                )}
              </svg>

              {lessons.map((sub, idx) => {
                const pt = stationPts[idx];
                const StationIcon = ICON_MAP[sub.iconKey] || Layers;
                const isDone = completedSubLessons.has(sub.id);
                const isCurrentActive = !isDone && idx === activeIdx;

                const pinClass = isDone
                  ? 'roadmap-pin--done'
                  : isCurrentActive
                  ? 'roadmap-pin--active'
                  : 'roadmap-pin--workspace';

                const cardClass = isDone
                  ? 'roadmap-card--done'
                  : isCurrentActive
                  ? 'roadmap-card--active'
                  : 'roadmap-card--workspace';

                const slotStateClass = isDone
                  ? 'roadmap-slot--done'
                  : isCurrentActive
                  ? 'roadmap-slot--active'
                  : 'roadmap-slot--workspace';

                return (
                  <div
                    key={sub.id}
                    className={`serpentine-slot ${slotStateClass}`}
                    style={{
                      left: `${((pt.x - SVG_VIEW_MIN_X) / SVG_VIEW_WIDTH) * 100}%`,
                      top: `${(pt.y / svgViewHeight) * 100}%`,
                    }}
                  >
                    <div
                      className={`roadmap-pin ${pinClass}`}
                      dir="ltr"
                      style={{ position: 'relative', top: 'auto' }}
                    >
                      {sub.num}
                    </div>
                    <span className="roadmap-stem" aria-hidden="true" />
                    <article
                      data-simo-target={isCurrentActive ? 'roadmap-active' : undefined}
                      className={`roadmap-card ${cardClass} serpentine-card`}
                      dir={isAr ? 'rtl' : 'ltr'}
                    >
                      {isCurrentActive && <span className="roadmap-active-dot" aria-hidden="true" />}

                      <div className="roadmap-node-icon">
                        <StationIcon size={15} />
                      </div>

                      <h3 className="roadmap-node-title">
                        {renderBidiText(isAr ? sub.titleAr : sub.titleEn)}
                      </h3>

                      <button
                        type="button"
                        className={`btn btn--sm card-stretched-btn ${
                          isCurrentActive ? 'btn--primary' : isDone ? 'btn--subtle' : 'btn--signal'
                        }`}
                        style={{ width: '100%' }}
                        onClick={() => onOpenSubLesson(sub.id)}
                      >
                        {isDone && <CheckCircle2 size={12} />}
                        <span>
                          {isDone
                            ? isAr
                              ? 'مكتمل'
                              : 'Done'
                            : isCurrentActive
                            ? isAr
                              ? 'ابدأ الآن'
                              : 'Start Now'
                            : isAr
                            ? 'افتح الدرس'
                            : 'Open'}
                        </span>
                      </button>
                    </article>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: '0.96rem' }}>
              {isAr ? `قائمة الدروس (${totalLessons} درساً)` : `All Lessons (${totalLessons})`}
            </strong>
            {lessons.map((sub) => {
              const StationIcon = ICON_MAP[sub.iconKey] || Layers;
              const isDone = completedSubLessons.has(sub.id);
              return (
                <div
                  key={sub.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '11px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--bg-subtle)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div className="roadmap-node-icon">
                      <StationIcon size={16} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                        {sub.num}. {renderBidiText(isAr ? sub.titleAr : sub.titleEn)}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                        {renderBidiText(isAr ? sub.summaryAr : sub.summaryEn)}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn btn--sm ${isDone ? 'btn--subtle' : 'btn--primary'}`}
                    onClick={() => onOpenSubLesson(sub.id)}
                  >
                    {isDone && <CheckCircle2 size={13} />}
                    <span>
                      {isDone
                        ? isAr
                          ? 'مكتمل — راجع'
                          : 'Done — Review'
                        : isAr
                        ? 'افتح الدرس'
                        : 'Open Lesson'}
                    </span>
                    <NextIcon size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Legend + List Toggle (keeps toggle clear of corner Simo dock pill) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div className="roadmap-legend">
            <span className="roadmap-legend-item">
              <span className="roadmap-legend-dot" style={{ background: 'var(--brand-primary)' }} />
              <span>{isAr ? 'الدرس التالي' : 'Next Lesson'}</span>
            </span>
            <span className="roadmap-legend-item">
              <span className="roadmap-legend-dot" style={{ background: 'var(--state-push)' }} />
              <span>{isAr ? 'مكتمل' : 'Completed'}</span>
            </span>
            <span className="roadmap-legend-item">
              <span className="roadmap-legend-dot" style={{ background: 'var(--accent-signal-fill)' }} />
              <span>{isAr ? 'متاح للاستكشاف' : 'Available'}</span>
            </span>
          </div>

          <button
            type="button"
            className="btn"
            onClick={onToggleConceptList}
          >
            <GitBranch size={15} style={{ color: 'var(--brand-primary)' }} />
            <span>
              {showConceptList
                ? isAr
                  ? 'العودة إلى خريطة الطريق'
                  : 'Back to Road Map'
                : isAr
                ? 'عرض قائمة الدروس'
                : 'View Lesson List'}
            </span>
            <NextIcon size={14} />
          </button>
        </div>
      </div>

      {/* Sidebar */}
      <aside className="topic-path-sidebar">
        <div data-simo-target="roadmap-progress" className="card progress-ring-card">
          <div style={{ position: 'relative', width: 104, height: 104, display: 'grid', placeItems: 'center' }}>
            <svg width="104" height="104" viewBox="0 0 104 104" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="52" cy="52" r={radius} fill="none" stroke="var(--bg-subtle)" strokeWidth="8" />
              <circle
                cx="52"
                cy="52"
                r={radius}
                fill="none"
                stroke={progressPct > 0 ? 'var(--brand-primary)' : 'var(--accent-signal)'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <strong
              dir="ltr"
              className="font-mono"
              style={{
                position: 'absolute',
                fontSize: '1.2rem',
                color: progressPct > 0 ? 'var(--brand-primary)' : 'var(--accent-signal)',
              }}
            >
              {progressPct}%
            </strong>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--brand-primary)' }} />
            <span>
              {completedCount === totalLessons
                ? isAr
                  ? 'أتممت جميع الدروس!'
                  : 'All Lessons Completed!'
                : isAr
                ? 'جاهز للمتابعة'
                : 'Ready to Continue'}
            </span>
          </div>

          <div className="progress-ring-stat-row">
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: 'var(--brand-primary-soft)',
                color: 'var(--brand-primary)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Play size={13} />
            </span>
            <div style={{ textAlign: isAr ? 'left' : 'right' }}>
              <div dir="ltr" className="font-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                {completedCount} / {totalLessons}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                {isAr ? 'دروس مكتملة' : 'Completed Lessons'}
              </div>
            </div>
          </div>

          <div className="progress-ring-stat-row">
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: 'var(--accent-signal-soft)',
                color: 'var(--accent-signal)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Star size={13} />
            </span>
            <div style={{ textAlign: isAr ? 'left' : 'right' }}>
              <div dir="ltr" className="font-mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                {xpPoints}
              </div>
              <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                {isAr ? 'نقطة خبرة' : 'XP Earned'}
              </div>
            </div>
          </div>

          {completedCount > 0 && (
            <button
              type="button"
              className="btn btn--sm btn--ghost"
              style={{ width: '100%', fontSize: '0.74rem' }}
              onClick={onResetProgress}
            >
              <RotateCcw size={12} />
              <span>{isAr ? 'إعادة ضبط التقدّم' : 'Reset Progress'}</span>
            </button>
          )}
        </div>

        <div className="card tip-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                background: 'var(--accent-signal-soft)',
                color: 'var(--accent-signal)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Lightbulb size={14} />
            </span>
            <strong style={{ fontSize: '0.9rem' }}>
              {isAr ? 'نصيحة سيمو' : 'Simo’s Tip'}
            </strong>
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
            {renderBidiText(isAr ? tipAr : tipEn)}
          </p>
          <span className="tip-card-accent" />
        </div>

        {!guideActive && onStartTour && (
          <button
            type="button"
            className="simo-dock-pill simo-dock-pill--inline"
            onClick={onStartTour}
          >
            <SimoOwl mood={completedCount === totalLessons ? 'verified' : 'idle'} size={30} />
            <span>{isAr ? 'جولة سيمو' : 'Simo Guide'}</span>
          </button>
        )}
      </aside>
    </div>
  );
}
