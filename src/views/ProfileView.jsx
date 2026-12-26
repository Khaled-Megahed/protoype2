import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Download,
  ExternalLink,
  Languages,
  Lock,
  LogOut,
  Moon,
  Pencil,
  Save,
  Settings,
  ShieldCheck,
  Sun,
  Target,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react';
import { DEMO_UI_COPY } from '../auth/demoSessionConfig';
import { ProfileAvatar } from '../components/profile/ProfileAvatar';
import { DifficultySignal } from '../components/ui/DifficultySignal';
import { AVATAR_PRESETS } from '../profile/avatarPresets';
import { buildCanonicalProfile } from '../profile/profileAggregator';
import {
  loadLocalProfile,
  saveLocalProfilePatch,
  subscribeProfileStorage,
} from '../profile/profileStorage';
import { downloadLocalLearningExport } from '../utils/localDb';
import { summarizeMistakes } from '../utils/mistakeTracker';
import { loadPracticeHistory } from '../utils/practiceHistory';
import { getAllTracksSummary } from '../utils/trackProgress';

const CATEGORY_LABELS = {
  learning: { ar: 'التعلّم', en: 'Learning' },
  practice: { ar: 'التدريب', en: 'Practice' },
  arena: { ar: 'ساحة التحديات', en: 'Arena' },
  mastery: { ar: 'الإتقان', en: 'Mastery' },
  consistency: { ar: 'الاستمرارية', en: 'Consistency' },
  credentials: { ar: 'الشهادات', en: 'Credentials' },
};

function getCategoryLabel(cat, isAr) {
  const entry = CATEGORY_LABELS[cat];
  return entry ? (isAr ? entry.ar : entry.en) : cat;
}

function getCertificateStatusLabel(status, isAr) {
  if (status === 'valid') return isAr ? 'صالحة' : 'Valid';
  if (status === 'revoked') return isAr ? 'ملغاة' : 'Revoked';
  if (status === 'withdrawn') return isAr ? 'مسحوبة' : 'Withdrawn';
  return String(status || '');
}

function AchievementProgressRow({ ach, isAr }) {
  const pct =
    ach.target > 0
      ? Math.min(100, Math.round((Number(ach.current || 0) / ach.target) * 100))
      : ach.unlocked
      ? 100
      : 0;
  return (
    <div className={`ref-badge-row ${ach.unlocked ? 'is-earned' : ''}`}>
      <div className="ref-badge-emblem" aria-hidden="true">
        {ach.unlocked ? <Award size={21} /> : <Lock size={19} />}
      </div>
      <div className="ref-badge-body">
        <div className="ref-badge-top">
          <div className="ref-badge-title-wrap">
            <strong style={{ fontSize: '0.9rem' }}>{isAr ? ach.titleAr : ach.titleEn}</strong>
            <span className="badge badge--neutral" style={{ fontSize: '0.68rem' }}>
              {getCategoryLabel(ach.category, isAr)}
            </span>
          </div>
          {ach.unlocked ? (
            <span className="badge badge--push" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <CheckCircle2 size={11} />
              <span>{isAr ? 'مُحقق' : 'Earned'}</span>
            </span>
          ) : (
            <span className="badge badge--neutral">{isAr ? 'مقفل' : 'Locked'}</span>
          )}
        </div>
        <span className="ref-badge-desc">{isAr ? ach.descAr : ach.descEn}</span>
        <div className="ref-badge-progress-wrap">
          <div className="ref-slim-bar">
            <div
              className={`ref-slim-bar-fill ${ach.unlocked ? 'is-done' : ''}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="ref-ratio">
            {ach.current}/{ach.target}
          </span>
        </div>
      </div>
    </div>
  );
}

export function ProfileView({
  lang = 'ar',
  theme = 'light',
  auth = null,
  sessionType = 'unauthenticated',
  onLogout = null,
  initialTab = 'overview',
  diagnosedMistakes = [],
  visitedStandalone = [],
  practiceSummary = null,
  onTabChange = null,
  onProfileUpdated = null,
  onToggleLang = null,
  onToggleTheme = null,
  onOpenLesson = null,
  onOpenPractice = null,
  onNavigate = null,
  onOpenRanking = null,
  onOpenCertificates = null,
  onOpenVerify = null,
}) {
  const isAr = lang === 'ar';
  const RowChevron = isAr ? ChevronLeft : ChevronRight;
  const activeTab = ['achievements', 'certificates', 'activity', 'settings'].includes(initialTab)
    ? initialTab
    : 'overview';
  const principalId = auth?.user?.id || 'simular-development-user';

  const [localProfile, setLocalProfile] = useState(() =>
    loadLocalProfile(principalId, { fallbackDisplayName: auth?.user?.displayName || (isAr ? 'متعلّم' : 'Learner') })
  );
  const [serverSummary, setServerSummary] = useState(null);
  const [loadingServer, setLoadingServer] = useState(true);

  // Settings form state
  const [formName, setFormName] = useState(localProfile.displayName);
  const [formAvatar, setFormAvatar] = useState(localProfile.avatarId);
  const [formBio, setFormBio] = useState(localProfile.bio);
  const [formCertName, setFormCertName] = useState('');
  const [formOptIn, setFormOptIn] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveError, setSaveError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  const isRealSession = sessionType === 'authenticated' && auth?.authEnabled !== false;
  const isDemoSession = sessionType === 'demo' && auth?.authEnabled !== false;
  const canShowSessionExit = Boolean(onLogout && (isRealSession || isDemoSession));
  const sessionExitLabel = isDemoSession
    ? isAr
      ? 'الخروج من الحساب التجريبي'
      : 'Exit Demo Account'
    : isAr
    ? 'تسجيل الخروج'
    : 'Sign Out';

  const handleSessionExit = async () => {
    if (!onLogout || loggingOut) return;
    setLoggingOut(true);
    try {
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  useEffect(() => {
    return subscribeProfileStorage(principalId, (next) => {
      setLocalProfile(next);
    });
  }, [principalId]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/profile/summary', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setServerSummary(data);
        setFormCertName(data.profile?.certificateDisplayName || '');
        setFormOptIn(Boolean(data.profile?.publicRankingOptIn));
        setFormVisible(Boolean(data.profile?.profileVisible));
        if (localProfile.revision === 0 && data.profile?.displayName) {
          const synced = {
            ...localProfile,
            displayName: data.profile.displayName,
            avatarId: data.profile.avatarId || localProfile.avatarId,
            bio: data.profile.bio ?? localProfile.bio,
            createdAt: data.profile.createdAt || localProfile.createdAt,
          };
          setLocalProfile(synced);
          setFormName(synced.displayName);
          setFormAvatar(synced.avatarId);
          setFormBio(synced.bio);
          onProfileUpdated?.(synced);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingServer(false);
      });
    return () => {
      cancelled = true;
    };
    // Sync server profile once on mount per principal without resetting in-progress edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [principalId]);

  const tracksSummary = useMemo(() => getAllTracksSummary(), []);
  const mistakeSummary = useMemo(() => summarizeMistakes(diagnosedMistakes), [diagnosedMistakes]);
  const practiceHistory = useMemo(() => loadPracticeHistory(), []);

  const profile = useMemo(
    () =>
      buildCanonicalProfile({
        auth,
        localProfile,
        tracksSummary,
        visitedStandalone,
        mistakeSummary,
        practiceSummary,
        practiceHistory,
        serverSummary,
        locale: lang,
        theme,
      }),
    [auth, localProfile, tracksSummary, visitedStandalone, mistakeSummary, practiceSummary, practiceHistory, serverSummary, lang, theme]
  );

  const earnedAchCount = profile.achievements.filter((a) => a.unlocked).length;
  const lockedAchCount = profile.achievements.length - earnedAchCount;
  const arenaAchList = profile.achievements.filter((a) => a.category === 'arena');
  const arenaAchEarned = arenaAchList.filter((a) => a.unlocked).length;
  const overallLearningPct =
    profile.learning.totalLessons > 0
      ? Math.round((profile.learning.completedLessons / profile.learning.totalLessons) * 100)
      : 0;
  const completedTracksCount = profile.learning.tracks.filter((t) => t.state === 'completed').length;
  const maxWeekly = Math.max(1, ...profile.weeklyActivity.map((d) => d.count));

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    setSaveError('');
    try {
      const localRes = saveLocalProfilePatch(principalId, {
        displayName: formName,
        avatarId: formAvatar,
        bio: formBio,
      });
      if (!localRes.ok) {
        const firstErr = Object.values(localRes.errors)[0] || 'Invalid profile fields.';
        setSaveError(firstErr);
        return;
      }
      setLocalProfile(localRes.profile);
      onProfileUpdated?.(localRes.profile);

      const apiRes = await fetch('/api/profile/update', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: localRes.profile.displayName,
          avatarId: localRes.profile.avatarId,
          bio: localRes.profile.bio,
          certificateDisplayName: formCertName.trim(),
          publicRankingOptIn: formOptIn,
          profileVisible: formVisible,
        }),
      });
      const apiData = await apiRes.json().catch(() => null);
      if (apiRes.ok && apiData?.profile) {
        setServerSummary((prev) => (prev ? { ...prev, profile: apiData.profile } : prev));
        setSaveMsg(isAr ? 'تم حفظ تعديلات الملف الشخصي والتفضيلات.' : 'Profile & preferences saved.');
      } else {
        setSaveError(apiData?.error?.message || (isAr ? 'حُفظ محلياً وتعذّر التحديث الخادمي.' : 'Saved locally; server sync failed.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRecommendation = () => {
    const rec = profile.nextRecommendation;
    if (rec.actionType === 'practice') onOpenPractice?.(rec.target);
    else if (rec.actionType === 'lesson') onOpenLesson?.(rec.target);
    else if (rec.actionType === 'arena') onNavigate?.('arena');
  };

  const navButton = (id, label, Icon, badgeText = null) => {
    const active = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={active}
        className={`ref-side-nav-btn ${active ? 'is-active' : ''}`}
        onClick={() => onTabChange?.(id)}
      >
        <span className="ref-side-nav-label">
          <Icon size={16} />
          <span>{label}</span>
        </span>
        {badgeText && (
          <span className="badge badge--mono" style={{ fontSize: '0.68rem' }}>
            {badgeText}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="ref-two-col ref-two-col--profile">
      {/* Grouped Sticky Side Rail */}
      <aside className="ref-rail ref-rail--first-mobile" aria-label={isAr ? 'قائمة الملف الشخصي' : 'Profile navigation'}>
        {/* Compact Learning Level Mini-Card (Desktop) */}
        <div className="panel ref-rail-card ref-profile-level-desktop">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: '0.88rem' }}>
              {isAr ? 'التقدّم في المنهج' : 'Curriculum Progress'}
            </strong>
            <span className="ref-ratio">{overallLearningPct}%</span>
          </div>
          <div className="ref-slim-bar">
            <div
              className={`ref-slim-bar-fill ${overallLearningPct >= 100 ? 'is-done' : ''}`}
              style={{ width: `${overallLearningPct}%` }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
            <span className="font-mono" dir="ltr">
              {profile.learning.completedLessons} / {profile.learning.totalLessons}
            </span>
            <span className="badge badge--brand" style={{ fontSize: '0.68rem' }}>
              {isAr ? profile.arena.rankTier?.labelAr || 'غير مصنّف' : profile.arena.rankTier?.labelEn || 'Unranked'}
            </span>
          </div>
        </div>

        {/* Grouped Sub-Navigation */}
        <div className="panel ref-side-nav">
          <div role="tablist" aria-label={isAr ? 'أقسام الملف الشخصي' : 'Profile sections'} style={{ display: 'contents' }}>
            <div className="ref-side-nav-group">
              <div className="ref-side-nav-heading">{isAr ? 'الملف الشخصي' : 'Profile'}</div>
              {navButton('overview', isAr ? 'نظرة عامة' : 'Overview', User)}
              {navButton('settings', isAr ? 'تعديل الملف والإعدادات' : 'Edit & Settings', Settings)}
            </div>

            <div className="ref-side-nav-group">
              <div className="ref-side-nav-heading">{isAr ? 'التقدّم والإنجازات' : 'Progress & Credentials'}</div>
              {navButton(
                'achievements',
                isAr ? 'الإنجازات' : 'Achievements',
                Award,
                `${earnedAchCount}/${profile.achievements.length}`
              )}
              {navButton(
                'certificates',
                isAr ? 'الشهادات' : 'Certificates',
                ShieldCheck,
                `${profile.certificates.officialCount}`
              )}
              {navButton('activity', isAr ? 'النشاط' : 'Activity', Activity)}
            </div>
          </div>

          <div className="ref-side-nav-group">
            <div className="ref-side-nav-heading">{isAr ? 'اختصارات المنصة' : 'Shortcuts'}</div>
            <button
              type="button"
              className="ref-side-nav-btn"
              onClick={() => onNavigate?.('progress')}
            >
              <span className="ref-side-nav-label">
                <TrendingUp size={16} />
                <span>{isAr ? 'التقدّم والأخطاء' : 'Progress & Errors'}</span>
              </span>
            </button>
            <button
              type="button"
              className="ref-side-nav-btn"
              onClick={() => onOpenRanking?.()}
            >
              <span className="ref-side-nav-label">
                <Trophy size={16} />
                <span>{isAr ? 'التصنيف والمتصدرون' : 'Arena Ranking'}</span>
              </span>
            </button>
          </div>

          {canShowSessionExit && (
            <div className="ref-side-nav-group">
              <div className="ref-side-nav-heading">{isAr ? 'الحساب' : 'Account'}</div>
              <button
                type="button"
                disabled={loggingOut}
                className={`ref-side-nav-btn ${isDemoSession ? 'profile-demo-exit-btn' : 'profile-signout-btn'}`}
                onClick={handleSessionExit}
              >
                <span className="ref-side-nav-label">
                  <LogOut size={16} />
                  <span>{sessionExitLabel}</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="ref-main">
        {/* Section A: Profile Cover Hero Card */}
        <section className="panel ref-profile-hero">
          <div className="ref-profile-cover">
            <button
              type="button"
              className="ref-profile-cover-edit"
              onClick={() => onTabChange?.('settings')}
              aria-label={isAr ? 'تعديل الملف الشخصي' : 'Edit Profile'}
              title={isAr ? 'تعديل الملف الشخصي' : 'Edit Profile'}
            >
              <Pencil size={17} />
            </button>
          </div>

          <div className="ref-profile-hero-body">
            <div className="ref-profile-avatar-ring">
              <ProfileAvatar avatarId={profile.avatarId} size={80} title={profile.displayName} />
            </div>

            <div className="ref-profile-name-row">
              <h1>{profile.displayName}</h1>
              {isDemoSession && (
                <span className="badge badge--predict" style={{ fontSize: '0.68rem' }}>
                  {isAr ? DEMO_UI_COPY.badgeAr : DEMO_UI_COPY.badgeEn}
                </span>
              )}
            </div>

            {profile.bio ? (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)', maxWidth: '56ch', overflowWrap: 'anywhere' }}>
                <bdi>{profile.bio}</bdi>
              </p>
            ) : (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                {isAr ? 'لا توجد نبذة بعد — يمكنك تخصيصها من الإعدادات.' : 'No bio yet — customize it in Settings.'}
              </p>
            )}

            <div className="ref-profile-meta-row">
              {profile.createdAt && (
                <span>
                  {isAr ? 'عضو منذ: ' : 'Member since: '}
                  <bdi dir="ltr">{new Date(profile.createdAt).toISOString().slice(0, 10)}</bdi>
                </span>
              )}
              {profile.arena.rankTier && (
                <span className="badge badge--brand">
                  {isAr ? profile.arena.rankTier.labelAr : profile.arena.rankTier.labelEn}
                </span>
              )}
              <span className="badge badge--mono" dir="ltr">
                {profile.arena.arenaScore} / {profile.arena.catalogCeiling.totalCeiling} pts
              </span>
            </div>

            <div className="ref-profile-cta-row">
              <button
                type="button"
                className="btn btn--sm btn--primary"
                style={{ minHeight: 40 }}
                onClick={handleRecommendation}
              >
                <span>{isAr ? 'تابع التعلّم' : 'Continue Learning'}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                style={{ minHeight: 40 }}
                onClick={() => onTabChange?.('settings')}
              >
                <Settings size={14} />
                <span>{isAr ? 'تعديل الملف' : 'Edit Profile'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <>
            {/* 4 Quick Statistics Cards */}
            <section
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(175px, 100%), 1fr))',
                gap: 10,
              }}
            >
              <div className="panel" style={{ padding: 14 }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  {isAr ? 'الدروس المكتملة' : 'Lessons Completed'}
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: 4 }} dir="ltr">
                  {profile.learning.completedLessons} / {profile.learning.totalLessons}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {isAr ? `${profile.learning.tracksExplored} / 6 مسارات` : `${profile.learning.tracksExplored} / 6 tracks`}
                </div>
              </div>

              <div className="panel" style={{ padding: 14 }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  {isAr ? 'دقّة التدريب' : 'Practice Accuracy'}
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: 4 }} dir="ltr">
                  {profile.practice.accuracy !== null ? `${profile.practice.accuracy}%` : '—'}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {profile.practice.attempts > 0 ? (
                    <bdi dir="ltr">{profile.practice.correctAttempts} / {profile.practice.attempts}</bdi>
                  ) : isAr ? (
                    'لا توجد محاولات بعد'
                  ) : (
                    'No attempts yet'
                  )}
                </div>
              </div>

              <div className="panel" style={{ padding: 14 }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  {isAr ? 'نقاط التحدي (Arena Score)' : 'Arena Score'}
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: 4 }} dir="ltr">
                  {profile.arena.arenaScore} / {profile.arena.catalogCeiling.totalCeiling}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {isAr ? (
                    <><bdi dir="ltr">{profile.arena.acceptedChallenges} / {profile.arena.totalEligible}</bdi> تحديات</>
                  ) : (
                    `${profile.arena.acceptedChallenges} / ${profile.arena.totalEligible} solved`
                  )}
                </div>
              </div>

              <div className="panel" style={{ padding: 14 }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  {isAr ? 'الإنجازات والشهادات' : 'Achievements & Certs'}
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, marginTop: 4 }} dir="ltr">
                  {earnedAchCount} / {profile.achievements.length}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {isAr
                    ? `الساحة: ${arenaAchEarned}/${arenaAchList.length} • رسمية: ${profile.certificates.officialCount}`
                    : `Arena: ${arenaAchEarned}/${arenaAchList.length} • Official: ${profile.certificates.officialCount}`}
                </div>
              </div>
            </section>

            {/* Actionable Next Step */}
            <section className="alert-box alert-box--info" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <div style={{ fontSize: '0.84rem' }}>
                <strong>{isAr ? 'الخطوة المقترحة: ' : 'Recommended Next: '}</strong>
                {isAr ? profile.nextRecommendation.titleAr : profile.nextRecommendation.titleEn} —{' '}
                {isAr ? profile.nextRecommendation.descAr : profile.nextRecommendation.descEn}
              </div>
              <button type="button" className="btn btn--sm btn--primary" style={{ minHeight: 40 }} onClick={handleRecommendation}>
                <span>{isAr ? 'ابدأ الآن' : 'Go'}</span>
              </button>
            </section>

            {/* Drill-Down Navigation Rows (Ref 02 Pattern) */}
            <section className="ref-drill-stack" aria-label={isAr ? 'ملخصات تفصيلية' : 'Detailed summaries'}>
              <button
                type="button"
                className="panel ref-drill-row"
                onClick={() => onNavigate?.('progress')}
              >
                <span className="ref-drill-start">
                  <span className="ref-drill-icon" aria-hidden="true">
                    <BookOpen size={20} />
                  </span>
                  <span className="ref-drill-copy">
                    <strong>{isAr ? 'ملخص رحلة التعلّم (6 مسارات رسمية)' : 'Learning Journey (6 Official Tracks)'}</strong>
                    <span>
                      {isAr
                        ? `${profile.learning.completedLessons} من ${profile.learning.totalLessons} درساً (${overallLearningPct}%) • ${completedTracksCount}/6 مكتمل`
                        : `${profile.learning.completedLessons} of ${profile.learning.totalLessons} lessons (${overallLearningPct}%) • ${completedTracksCount}/6 completed`}
                    </span>
                  </span>
                </span>
                <RowChevron size={18} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
              </button>

              <button
                type="button"
                className="panel ref-drill-row"
                onClick={() => onOpenRanking?.()}
              >
                <span className="ref-drill-start">
                  <span className="ref-drill-icon ref-drill-icon--signal" aria-hidden="true">
                    <Trophy size={20} />
                  </span>
                  <span className="ref-drill-copy">
                    <strong>{isAr ? 'الأداء والتصنيف في الساحة (Arena)' : 'Arena Performance & Ranking'}</strong>
                    <span>
                      {isAr
                        ? `${profile.arena.acceptedChallenges}/${profile.arena.totalEligible} تحديات محلولة • ${profile.arena.arenaScore} / ${profile.arena.catalogCeiling.totalCeiling} نقطة`
                        : `${profile.arena.acceptedChallenges}/${profile.arena.totalEligible} solved • ${profile.arena.arenaScore} / ${profile.arena.catalogCeiling.totalCeiling} pts`}
                    </span>
                  </span>
                </span>
                <RowChevron size={18} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
              </button>

              <button
                type="button"
                className="panel ref-drill-row"
                onClick={() => onOpenCertificates?.()}
              >
                <span className="ref-drill-start">
                  <span className="ref-drill-icon ref-drill-icon--push" aria-hidden="true">
                    <ShieldCheck size={20} />
                  </span>
                  <span className="ref-drill-copy">
                    <strong>{isAr ? 'الشهادات والتقييمات المعتمدة' : 'Certificates & Assessments'}</strong>
                    <span>
                      {isAr
                        ? `${profile.certificates.officialCount} شهادة رسمية صادرة`
                        : `${profile.certificates.officialCount} official certificates issued`}
                    </span>
                  </span>
                </span>
                <RowChevron size={18} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
              </button>
            </section>

            {/* Compact Track Chips + Standalone Lab Line (keeps quick jump access without duplicating full 6-track cards) */}
            <section className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {profile.learning.tracks.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    className={`chip-btn ${tr.state === 'completed' ? 'is-active' : ''}`}
                    style={{ minHeight: 40, fontSize: '0.78rem' }}
                    onClick={() => onOpenLesson?.(tr.id)}
                  >
                    <span>{isAr ? tr.ar : tr.en}</span>
                    <span className="font-mono" dir="ltr" style={{ marginInlineStart: 6, opacity: 0.85 }}>
                      {tr.pct}%
                    </span>
                  </button>
                ))}
              </div>

              {(profile.learning.standaloneLabs || []).map((lab) => (
                <div
                  key={lab.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-subtle)',
                    fontSize: '0.8rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <span>
                    <strong>{isAr ? lab.titleAr : lab.titleEn}</strong> — {isAr ? lab.statusAr : lab.statusEn}{' '}
                    ({isAr ? `خارج إجمالي ${profile.learning.totalLessons} درساً` : `excluded from ${profile.learning.totalLessons}-lesson total`})
                  </span>
                  <button type="button" className="btn btn--sm btn--ghost" style={{ minHeight: 38 }} onClick={() => onOpenLesson?.(lab.id)}>
                    {isAr ? 'افتح المختبر' : 'Open Lab'}
                  </button>
                </div>
              ))}

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid var(--border-subtle)', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', fontSize: '0.78rem' }}>
                  <DifficultySignal difficulty="Easy" lang={lang} />
                  <span className="ref-ratio">
                    {profile.arena.difficultyBreakdown.Easy || 0}/{profile.arena.catalogCeiling.easyCount}
                  </span>
                  <DifficultySignal difficulty="Medium" lang={lang} />
                  <span className="ref-ratio">
                    {profile.arena.difficultyBreakdown.Medium || 0}/{profile.arena.catalogCeiling.mediumCount}
                  </span>
                </div>
                <button type="button" className="btn btn--sm btn--subtle" style={{ minHeight: 38 }} onClick={() => onNavigate?.('arena')}>
                  <Code2 size={14} />
                  <span>{isAr ? 'افتح الساحة' : 'Open Arena'}</span>
                </button>
              </div>
            </section>

            {/* Achievements Preview with Progress Bars (Ref 02 Pattern) */}
            <section className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <h2 style={{ margin: 0, fontSize: '1.02rem' }}>
                    {isAr ? 'الشارات والإنجازات' : 'Badges & Achievements'}
                  </h2>
                  <span className="badge badge--mono">
                    {earnedAchCount}/{profile.achievements.length}
                  </span>
                </div>
                <button
                  type="button"
                  className="ref-rail-link"
                  onClick={() => onTabChange?.('achievements')}
                >
                  {isAr ? 'عرض الكل' : 'View All'}
                </button>
              </div>
              <div className="ref-badge-list">
                {profile.achievements.slice(0, 4).map((ach) => (
                  <AchievementProgressRow key={ach.id} ach={ach} isAr={isAr} />
                ))}
              </div>
            </section>
          </>
        )}

        {/* Achievements Tab */}
        {activeTab === 'achievements' && (
          <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Award size={18} style={{ color: 'var(--brand-primary)' }} />
                  <span>{isAr ? `الإنجازات (${earnedAchCount} / ${profile.achievements.length})` : `Achievements (${earnedAchCount} / ${profile.achievements.length})`}</span>
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                  {isAr
                    ? 'إنجازاتك ومعالم تقدّمك عبر الدروس والتدريبات وساحة التحديات.'
                    : 'Your progress milestones across lessons, practice, and Arena challenges.'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="badge badge--push">{isAr ? `مُحقق: ${earnedAchCount}` : `Earned: ${earnedAchCount}`}</span>
                <span className="badge badge--neutral">{isAr ? `مقفل: ${lockedAchCount}` : `Locked: ${lockedAchCount}`}</span>
                <span className="badge badge--brand">
                  {isAr ? `الساحة: ${arenaAchEarned} / ${arenaAchList.length}` : `Arena: ${arenaAchEarned} / ${arenaAchList.length}`}
                </span>
              </div>
            </div>

            <div className="ref-badge-list">
              {profile.achievements.map((ach) => (
                <AchievementProgressRow key={ach.id} ach={ach} isAr={isAr} />
              ))}
            </div>
          </section>
        )}

        {/* Certificates Tab */}
        {activeTab === 'certificates' && (
          <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={18} style={{ color: 'var(--brand-primary)' }} />
                <span>{isAr ? 'الشهادات الصادرة' : 'Issued Certificates'}</span>
              </h2>
              <button type="button" className="btn btn--sm btn--primary" style={{ minHeight: 40 }} onClick={() => onOpenCertificates?.()}>
                <span>{isAr ? 'عرض كل الشهادات والتقييمات' : 'View All Certificates'}</span>
              </button>
            </div>
            {loadingServer ? (
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                {isAr ? 'جاري التحميل...' : 'Loading...'}
              </p>
            ) : profile.certificates.earned.length === 0 ? (
              <div style={{ padding: 14, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'لا توجد شهادات صادرة بعد. يمكنك إكمال تقييمات المسارات المتاحة من مركز الشهادات.'
                  : 'No certificates issued yet. Complete available track Capstones in the Certificate Center.'}
              </div>
            ) : (
              profile.certificates.earned.map((c) => (
                <div key={c.certificateId} style={{ border: '1px solid var(--border-default)', borderRadius: 'var(--radius-sm)', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong>{isAr ? c.titleAr : c.titleEn}</strong>
                    <div style={{ display: 'flex', gap: 5 }}>
                      {c.isDevelopmentPreview && <span className="badge badge--predict">DEVELOPMENT PREVIEW</span>}
                      <span className={`badge ${c.status === 'valid' ? 'badge--push' : 'badge--neutral'}`}>{getCertificateStatusLabel(c.status, isAr)}</span>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                    <span className="font-mono" dir="ltr">{c.certificateId}</span> • <span className="font-mono" dir="ltr">{new Date(c.issuedAt).toISOString().slice(0, 10)}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <a href={`/api/certificates/pdf?id=${encodeURIComponent(c.certificateId)}`} className="btn btn--sm btn--primary" style={{ minHeight: 40, textDecoration: 'none' }} target="_blank" rel="noreferrer">
                      <Download size={13} />
                      <span>{isAr ? 'تحميل PDF' : 'Download PDF'}</span>
                    </a>
                    <button type="button" className="btn btn--sm btn--subtle" style={{ minHeight: 40 }} onClick={() => onOpenVerify?.(c.certificateId)}>
                      <ExternalLink size={13} />
                      <span>{isAr ? 'التحقق' : 'Verify'}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* Activity Tab */}
        {activeTab === 'activity' && (
          <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Activity size={18} style={{ color: 'var(--brand-primary)' }} />
              <span>{isAr ? 'النشاط الفعلي (آخر 7 أيام)' : 'Real Activity (Past 7 Days)'}</span>
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 108 }} role="img" aria-label={isAr ? 'رسم بياني للنشاط الأسبوعي' : 'Weekly activity bar chart'}>
              {profile.weeklyActivity.map((d) => {
                const pct = d.count > 0 ? Math.max(18, Math.round((d.count / maxWeekly) * 100)) : 8;
                return (
                  <div key={d.date} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
                    <div
                      title={`${d.date}: ${d.count}`}
                      style={{
                        width: '100%',
                        maxWidth: 38,
                        height: `${pct}%`,
                        borderRadius: 5,
                        background: d.count > 0 ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      }}
                    />
                    <span className="font-mono" style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }} dir="ltr">
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {profile.recentActivity.length === 0 ? (
              <div style={{ padding: 14, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                {isAr
                  ? 'لا يوجد نشاط تعليمي مسجّل بعد. سيظهر هنا تقدّمك في التدريبات وساحة التحديات والاختبارات.'
                  : 'No learning activity recorded yet. Your practice sessions, Arena submissions, and assessments will appear here.'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {profile.recentActivity.slice(0, 20).map((ev) => (
                  <div
                    key={`${ev.type}-${ev.id}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                      padding: 10,
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <span>{isAr ? ev.titleAr : ev.titleEn}</span>
                    <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }} dir="ltr">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Settings Tab (Sole Identity & Privacy Form in SIMULAR) */}
        {activeTab === 'settings' && (
          <section className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Settings size={18} style={{ color: 'var(--brand-primary)' }} />
              <span>{isAr ? 'تخصيص الملف والتفضيلات' : 'Profile Customization & Preferences'}</span>
            </h2>

            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 560 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.84rem' }}>
                <span>{isAr ? 'الاسم المعروض (2–60 حرفاً)' : 'Display Name (2–60 chars)'}</span>
                <input
                  type="text"
                  className="input-field"
                  style={{ minHeight: 42 }}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  minLength={2}
                  maxLength={60}
                  required
                />
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: '0.84rem' }}>{isAr ? 'اختر الصورة الرمزية (مدمجة في SIMULAR)' : 'Choose Built-In Avatar'}</span>
                <div role="radiogroup" aria-label={isAr ? 'الصور الرمزية' : 'Avatar presets'} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(130px, 100%), 1fr))', gap: 8 }}>
                  {AVATAR_PRESETS.map((preset) => {
                    const selected = formAvatar === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setFormAvatar(preset.id)}
                        className={`btn btn--sm ${selected ? 'btn--primary' : 'btn--subtle'}`}
                        style={{ minHeight: 48, justifyContent: 'flex-start', gap: 8 }}
                      >
                        <ProfileAvatar avatarId={preset.id} size={28} />
                        <span style={{ fontSize: '0.76rem' }}>{isAr ? preset.ar : preset.en}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.84rem' }}>
                <span>{isAr ? 'نبذة مختصرة (حتى 220 حرفاً)' : 'Short Bio (max 220 chars)'}</span>
                <textarea
                  className="input-field"
                  rows={3}
                  maxLength={220}
                  value={formBio}
                  onChange={(e) => setFormBio(e.target.value)}
                />
                <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }} dir="ltr">{formBio.length} / 220</span>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.84rem' }}>
                <span>{isAr ? 'الاسم المعتمد للشهادات — اختياري (يستخدم الاسم المعروض افتراضياً)' : 'Certificate Display Name — Optional (defaults to Display Name)'}</span>
                <input
                  type="text"
                  className="input-field"
                  style={{ minHeight: 42 }}
                  maxLength={80}
                  value={formCertName}
                  onChange={(e) => setFormCertName(e.target.value)}
                  placeholder={formName || profile.displayName}
                />
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', minHeight: 40, cursor: 'pointer' }}>
                <input type="checkbox" checked={formOptIn} onChange={(e) => setFormOptIn(e.target.checked)} />
                <span>{isAr ? 'الظهور في لوحة المتصدرين العامة' : 'Appear on public leaderboards'}</span>
              </label>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', minHeight: 40, cursor: 'pointer' }}>
                <input type="checkbox" checked={formVisible} onChange={(e) => setFormVisible(e.target.checked)} />
                <span>{isAr ? 'إتاحة عرض ملفي الشخصي في الساحة' : 'Allow public visibility of Arena profile'}</span>
              </label>

              <button type="submit" className="btn btn--sm btn--primary" style={{ minHeight: 42, alignSelf: 'flex-start' }} disabled={saving}>
                <Save size={14} />
                <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التغييرات' : 'Save Changes'}</span>
              </button>

              {saveMsg && <div className="alert-box alert-box--success" style={{ fontSize: '0.82rem' }}>{saveMsg}</div>}
              {saveError && <div className="alert-box alert-box--error" style={{ fontSize: '0.82rem' }}>{saveError}</div>}
            </form>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
              <button type="button" className="btn btn--sm btn--subtle" style={{ minHeight: 40 }} onClick={onToggleLang}>
                <Languages size={14} />
                <span>{isAr ? 'Switch to English' : 'التبديل إلى العربية'}</span>
              </button>
              <button type="button" className="btn btn--sm btn--subtle" style={{ minHeight: 40 }} onClick={onToggleTheme}>
                {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
                <span>{theme === 'light' ? (isAr ? 'الوضع الليلي' : 'Dark Mode') : isAr ? 'الوضع النهاري' : 'Light Mode'}</span>
              </button>
              <button type="button" className="btn btn--sm btn--subtle" style={{ minHeight: 40 }} onClick={() => downloadLocalLearningExport()}>
                <Download size={14} />
                <span>{isAr ? 'تصدير تقدّمي (JSON)' : 'Export Progress (JSON)'}</span>
              </button>
            </div>

            {isRealSession ? (
              <div className="profile-session-panel">
                <div className="profile-session-copy">
                  <strong>{isAr ? 'الجلسة الحالية' : 'Account Session'}</strong>
                  <span>
                    {auth?.user?.email ? (
                      <>
                        {isAr ? 'مسجّل الدخول عبر: ' : 'Signed in as: '}
                        <bdi dir="ltr" className="font-mono">{auth.user.email}</bdi>
                      </>
                    ) : isAr ? (
                      'أنت مسجّل الدخول بحسابك الشخصي في سيميولار.'
                    ) : (
                      'You are signed in with your SIMULAR account.'
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loggingOut}
                  className="btn btn--sm profile-signout-btn"
                  onClick={handleSessionExit}
                >
                  <LogOut size={15} />
                  <span>{sessionExitLabel}</span>
                </button>
              </div>
            ) : isDemoSession ? (
              <div className="profile-session-panel profile-session-panel--demo">
                <div className="profile-session-copy">
                  <strong>
                    {isAr ? DEMO_UI_COPY.badgeAr : DEMO_UI_COPY.badgeEn}
                  </strong>
                  <span>
                    {isAr
                      ? 'أنت تتصفح المنصة حالياً عبر حساب تجريبي مؤقت. يمكنك إنشاء حسابك الخاص في أي وقت لحفظ تقدّمك بشكل دائم.'
                      : 'You are currently exploring SIMULAR with a temporary demo account. Create your own account anytime to save your progress permanently.'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loggingOut}
                  className="btn btn--sm profile-demo-exit-btn"
                  onClick={handleSessionExit}
                >
                  <LogOut size={15} />
                  <span>{sessionExitLabel}</span>
                </button>
              </div>
            ) : (
              <div className="alert-box alert-box--info" style={{ fontSize: '0.8rem' }}>
                <Target size={15} style={{ flexShrink: 0 }} />
                <span>
                  {isAr
                    ? `وضع المصادقة التطويري مفعّل حالياً (المعرّف الثابت: ${profile.principalId}). خيارات تغيير كلمة المرور والتحقق من البريد وتسجيل الخروج مخفية لحين تفعيل المصادقة الحقيقية.`
                    : `Development Authentication mode is active (stable principal: ${profile.principalId}). Password, email verification, and logout controls remain dormant until real authentication is enabled.`}
                </span>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
