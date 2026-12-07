import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Cpu,
  Database,
  Flag,
  GitBranch,
  Layers,
  Lightbulb,
  Lock,
  Play,
  Puzzle,
  Search,
  Shuffle,
  Star,
  Zap,
} from 'lucide-react';
import { SUBJECT_CATALOG } from '../data/catalogData';
import { SimoOwl } from '../components/brand/SimoOwl';
import { SubjectSchematic } from '../components/brand/SubjectSchematic';

const ICON_MAP = {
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

export function ExploreView({
  lang = 'ar',
  completedStagesCount = 1,
  onSelectLessonToStudy,
  onOpenWorkspaceComponent,
}) {
  const isAr = lang === 'ar';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState(null);
  const [showConceptList, setShowConceptList] = useState(false);

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const selectedSubject = SUBJECT_CATALOG.find((s) => s.id === selectedSubjectId) || null;

  // STEP 2: Topic Winding Learning Path (matches user's reference layout cleanly)
  if (selectedSubject) {
    const totalLessons = selectedSubject.lessons.length;
    const activeLessonIndex = selectedSubject.lessons.findIndex(
      (l) => l.status === 'available' || l.status === 'workspace'
    );
    const hasStarted = selectedSubject.id === 'data-structures' && completedStagesCount > 1;
    const completedCount = hasStarted ? 1 : 0;
    const progressPct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
    const xpPoints = completedCount * 50;

    // SVG Ring circumference (r=42 -> 2 * pi * 42 = 263.89)
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (progressPct / 100) * circumference;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Back Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => {
              setSelectedSubjectId(null);
              setShowConceptList(false);
            }}
          >
            <BackArrow size={15} />
            <span>{isAr ? 'العودة إلى المواد الدراسية' : 'Back to All Subjects'}</span>
          </button>

          <span className="badge badge--mono">
            {totalLessons} {isAr ? 'مفاهيم في هذا المسار' : 'Concepts in Track'}
          </span>
        </div>

        {/* Two-Column Topic Roadmap Layout */}
        <div className="topic-path-layout">
          {/* Main Column: Header + Simo + Winding Roadmap Stage */}
          <div className="topic-path-main">
            <div className="topic-path-hero">
              <div>
                <span className="badge badge--brand" style={{ marginBottom: 8 }}>
                  {isAr ? 'رحلة تعلّمك في' : 'Your Learning Journey in'}
                </span>
                <h1 style={{ margin: 0, fontSize: '1.8rem' }}>
                  {isAr ? selectedSubject.titleAr : selectedSubject.titleEn}
                </h1>
                <p style={{ margin: '6px 0 0', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                  {isAr ? selectedSubject.summaryAr : selectedSubject.summaryEn}
                </p>
              </div>

              <div className="simo-speech-wrap">
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <SimoOwl mood="idle" size={62} />
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'سيمو' : 'simo'}
                  </span>
                </div>
                <div className="simo-speech-bubble">
                  {isAr ? selectedSubject.simoGreetAr : selectedSubject.simoGreetEn}
                </div>
              </div>
            </div>

            {!showConceptList ? (
              <div className="roadmap-stage arabesque-stage">
                <div className="roadmap-canvas">
                  {/* Subtle Dashed Sine Wave & Pedestals SVG */}
                  <svg
                    className="roadmap-wave-svg"
                    viewBox="0 0 1000 160"
                    fill="none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 85 110 C 185 110, 215 48, 300 48 C 385 48, 415 110, 500 110 C 585 110, 615 48, 700 48 C 785 48, 815 110, 915 110"
                      stroke="var(--border-strong)"
                      strokeWidth="2.5"
                      strokeDasharray="6 6"
                      opacity="0.7"
                    />
                    <ellipse cx="205" cy="94" rx="28" ry="8" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeWidth="1.2" />
                    <ellipse cx="405" cy="94" rx="28" ry="8" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeWidth="1.2" />
                    <ellipse cx="605" cy="94" rx="28" ry="8" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeWidth="1.2" />
                    <ellipse cx="805" cy="94" rx="28" ry="8" fill="var(--bg-subtle)" stroke="var(--border-default)" strokeWidth="1.2" />
                  </svg>

                  {/* 5 Staggered Lesson Stations */}
                  <div className="roadmap-nodes-row">
                    {selectedSubject.lessons.map((lesson, idx) => {
                      const StationIcon = ICON_MAP[lesson.icon] || Layers;
                      const isHigh = idx % 2 === 1;
                      const isPrimaryActive =
                        lesson.status === 'available' && idx === activeLessonIndex;
                      const isInteractive =
                        lesson.status === 'available' || lesson.status === 'workspace';
                      const isLocked = !isInteractive;

                      return (
                        <div
                          key={lesson.id}
                          className={`roadmap-node ${isHigh ? 'is-high' : 'is-low'} ${
                            isPrimaryActive
                              ? 'roadmap-node--active'
                              : lesson.status === 'workspace'
                              ? 'roadmap-node--workspace'
                              : isLocked
                              ? 'roadmap-node--locked'
                              : ''
                          }`}
                        >
                          {isPrimaryActive && <span className="roadmap-active-dot" aria-hidden="true" />}
                          {isLocked && (
                            <span className="roadmap-lock-badge" aria-label={isAr ? 'مغلق' : 'Locked'}>
                              <Lock size={12} />
                            </span>
                          )}

                          <div className="roadmap-node-icon">
                            <StationIcon size={18} />
                          </div>

                          <h3 className="roadmap-node-title">
                            {isAr ? lesson.titleAr : lesson.titleEn}
                          </h3>

                          {lesson.status === 'available' && (
                            <button
                              type="button"
                              className="btn btn--sm btn--primary"
                              onClick={() =>
                                onSelectLessonToStudy && onSelectLessonToStudy(lesson.id)
                              }
                            >
                              <span>{isAr ? 'ابدأ الآن' : 'Start Now'}</span>
                            </button>
                          )}

                          {lesson.status === 'workspace' && (
                            <button
                              type="button"
                              className="btn btn--sm btn--signal"
                              onClick={() =>
                                onOpenWorkspaceComponent && onOpenWorkspaceComponent(lesson.id)
                              }
                            >
                              <span>{isAr ? 'جرّب الآن' : 'Try Free'}</span>
                            </button>
                          )}

                          {isLocked && (
                            <span className="badge badge--default" style={{ fontSize: '0.72rem' }}>
                              {isAr ? 'مغلق' : 'Locked'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* Concept List / Index View Toggle */
              <div className="card card--padded" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong style={{ fontSize: '0.96rem' }}>
                  {isAr ? 'قائمة مفاهيم المسار' : 'Track Concept List'}
                </strong>
                {selectedSubject.lessons.map((lesson, idx) => {
                  const StationIcon = ICON_MAP[lesson.icon] || Layers;
                  return (
                    <div
                      key={lesson.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-subtle)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="roadmap-node-icon">
                          <StationIcon size={17} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                            {idx + 1}. {isAr ? lesson.titleAr : lesson.titleEn}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                            {isAr ? lesson.summaryAr : lesson.summaryEn}
                          </div>
                        </div>
                      </div>

                      {lesson.status === 'available' ? (
                        <button
                          type="button"
                          className="btn btn--sm btn--primary"
                          onClick={() => onSelectLessonToStudy && onSelectLessonToStudy(lesson.id)}
                        >
                          <span>{isAr ? 'ابدأ الآن' : 'Start Now'}</span>
                          <ArrowIcon size={13} />
                        </button>
                      ) : lesson.status === 'workspace' ? (
                        <button
                          type="button"
                          className="btn btn--sm btn--signal"
                          onClick={() =>
                            onOpenWorkspaceComponent && onOpenWorkspaceComponent(lesson.id)
                          }
                        >
                          <span>{isAr ? 'افتح في المساحة الحرة' : 'Open Free Space'}</span>
                        </button>
                      ) : (
                        <span className="badge badge--default">
                          <Lock size={11} />
                          <span>{isAr ? 'قريباً' : 'Locked'}</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Concept Map Toggle Button */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setShowConceptList((v) => !v)}
              >
                <GitBranch size={15} style={{ color: 'var(--brand-primary)' }} />
                <span>
                  {showConceptList
                    ? isAr
                      ? 'العودة إلى المسار التفاعلي'
                      : 'Back to Visual Path'
                    : isAr
                    ? 'عرض خريطة المفاهيم'
                    : 'View Concept Map'}
                </span>
                <ArrowIcon size={14} />
              </button>
            </div>
          </div>

          {/* Right/Left Sidebar: Progress Ring + Stat Rows + Tip of the Day */}
          <aside className="topic-path-sidebar">
            <div className="card progress-ring-card">
              <div style={{ position: 'relative', width: 104, height: 104, display: 'grid', placeItems: 'center' }}>
                <svg width="104" height="104" viewBox="0 0 104 104" style={{ transform: 'rotate(-90deg)' }}>
                  <circle
                    cx="52"
                    cy="52"
                    r={radius}
                    fill="none"
                    stroke="var(--bg-subtle)"
                    strokeWidth="8"
                  />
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
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: 'var(--brand-primary)',
                  }}
                />
                <span>{isAr ? 'جاهز للبدء' : 'Ready to Start'}</span>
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
                    {isAr ? 'مفاهيم مكتملة' : 'Completed Concepts'}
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
                  {isAr ? 'نصيحة اليوم' : 'Tip of the Day'}
                </strong>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                {isAr ? selectedSubject.tipAr : selectedSubject.tipEn}
              </p>
              <span className="tip-card-accent" />
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // STEP 1: Topics / Subjects Grid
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <span className="section-kicker">
          <span className="diamond-bullet" />
          <span>{isAr ? 'استكشف الدروس' : 'Explore Topics'}</span>
        </span>
        <h1 style={{ margin: '4px 0 0', fontSize: '1.5rem' }}>
          {isAr ? 'اختر المادة الدراسية لفتح مسارها التفاعلي' : 'Choose a CS Subject to Open Its Learning Path'}
        </h1>
        <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
          {isAr
            ? 'دروس تفاعلية في مختلف فروع علوم الحاسب: هياكل البيانات، الخوارزميات، أنظمة التشغيل، والمعمارية.'
            : 'Interactive Computer Science tracks covering Data Structures, Algorithms, Operating Systems, and Computer Architecture.'}
        </p>
      </div>

      <div className="catalog-toolbar">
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
        </div>

        <div className="segmented-control">
          {[
            { id: 'all', ar: 'الكل', en: 'All' },
            { id: 'ds-algo', ar: 'الهياكل والخوارزميات', en: 'DSA' },
            { id: 'systems', ar: 'الأنظمة والعمارة', en: 'Systems' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`segmented-btn ${category === cat.id ? 'is-active' : ''}`}
              onClick={() => setCategory(cat.id)}
            >
              {isAr ? cat.ar : cat.en}
            </button>
          ))}
        </div>
      </div>

      <div className="subjects-grid">
        {filtered.map((subj) => {
          const isReady = subj.status === 'available';

          return (
            <div
              key={subj.id}
              className="card card--interactive subject-card"
              onClick={() => setSelectedSubjectId(subj.id)}
              style={{ cursor: 'pointer' }}
            >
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
                    {isAr ? subj.summaryAr : subj.summaryEn}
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
                      {subj.lessons.length} {isAr ? 'مفاهيم' : 'Lessons'}
                    </span>
                  </span>
                </div>

                <div style={{ marginTop: 'auto', paddingTop: 4 }}>
                  <button
                    type="button"
                    className={`btn ${isReady ? 'btn--primary' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSubjectId(subj.id);
                    }}
                  >
                    <span>{isAr ? 'استكشف رحلة التعلم' : 'Explore Learning Path'}</span>
                    <ArrowIcon size={14} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
