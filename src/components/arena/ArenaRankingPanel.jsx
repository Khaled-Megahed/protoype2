import { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Globe,
  Layers,
  Lock,
  Settings,
  Trophy,
  User,
} from 'lucide-react';
import { ProfileAvatar } from '../profile/ProfileAvatar';
import { DifficultySignal } from '../ui/DifficultySignal';
import { DisclosureAccordion } from '../ui/DisclosureAccordion';
import { getArenaTopicLabel } from './arenaTopics';
import { RankTierCrestStrip } from './RankTierCrestStrip';

const SCOPES = [
  { id: 'global', ar: 'العالمي', en: 'Global', icon: Globe },
  { id: 'weekly', ar: 'الأسبوعي', en: 'Weekly', icon: Calendar },
  { id: 'monthly', ar: 'الشهري', en: 'Monthly', icon: CalendarDays },
  { id: 'topic', ar: 'حسب الموضوع', en: 'Topic', icon: Layers },
];

const TOPIC_OPTIONS = [
  { id: 'all', ar: 'كل المواضيع', en: 'All Topics' },
  { id: 'stack', ar: 'المكدس (Stack)', en: 'Stack' },
  { id: 'queue', ar: 'الطابور (Queue)', en: 'Queue' },
  { id: 'linear-search', ar: 'البحث الخطي', en: 'Linear Search' },
  { id: 'binary-search', ar: 'البحث الثنائي', en: 'Binary Search' },
  { id: 'memory', ar: 'الذاكرة', en: 'Memory' },
];

export function ArenaRankingPanel({
  mode = 'ranking', // 'ranking' | 'profile'
  lang = 'ar',
  profileIdentity = null,
  onOpenAuth = null,
  onOpenProfileTab = null,
  initialScope = 'global',
  initialTopic = 'all',
  onScopeChange = null,
}) {
  const isAr = lang === 'ar';
  const [localScope, setLocalScope] = useState(initialScope || 'global');
  const [localTopic, setLocalTopic] = useState(initialTopic || 'all');
  const scope = onScopeChange ? (initialScope || 'global') : localScope;
  const topic = onScopeChange ? (initialTopic || 'all') : localTopic;

  const [summary, setSummary] = useState(null);
  const [board, setBoard] = useState(null);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ranking/summary', { credentials: 'include' })
      .then(async (r) => {
        if (cancelled) return;
        if (r.status === 401) {
          setAuthRequired(true);
          setSummary(null);
          setError('');
          return;
        }
        const d = await r.json().catch(() => null);
        if (cancelled) return;
        if (!r.ok || !d) {
          setError(d?.error?.message || (isAr ? 'تعذّر تحميل ملخص التصنيف.' : 'Failed to load ranking summary.'));
          return;
        }
        setAuthRequired(false);
        setSummary(d);
        setError('');
      })
      .catch(() => {
        if (!cancelled) setError(isAr ? 'تعذّر تحميل ملخص التصنيف.' : 'Failed to load ranking summary.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAr]);

  useEffect(() => {
    if (mode !== 'ranking' || authRequired) return undefined;
    let cancelled = false;
    const params = new URLSearchParams({ scope });
    if (scope === 'topic' && topic !== 'all') params.set('topic', topic);

    fetch(`/api/ranking/leaderboard?${params.toString()}`, { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setBoard(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mode, scope, topic, authRequired]);

  useEffect(() => {
    if (mode !== 'profile' || authRequired) return undefined;
    let cancelled = false;
    fetch('/api/ranking/profile', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setProfileData(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mode, authRequired]);

  const handleScopeSelect = (nextScope) => {
    setLocalScope(nextScope);
    onScopeChange?.(nextScope, nextScope === 'topic' ? topic : 'all');
  };

  const handleTopicSelect = (nextTopic) => {
    setLocalTopic(nextTopic);
    onScopeChange?.('topic', nextTopic);
  };

  if (loading) {
    return (
      <div className="panel" style={{ padding: 16, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
        {isAr ? 'جاري تحميل نظام التصنيف...' : 'Loading ranking system...'}
      </div>
    );
  }

  if (authRequired) {
    return (
      <div
        className="panel"
        style={{
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 12,
        }}
      >
        <Trophy size={28} style={{ color: 'var(--accent-signal)' }} />
        <strong style={{ fontSize: '1.02rem' }}>
          {isAr
            ? 'سجّل الدخول لعرض التصنيف ولوحة المتصدرين'
            : 'Sign in to view your Arena ranking and leaderboard'}
        </strong>
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)', maxWidth: '46ch', lineHeight: 1.6 }}>
          {isAr
            ? 'أنشئ حساباً أو سجّل دخولك لمتابعة نقاط التحدي وترتيبك وإنجازاتك في ساحة التحديات.'
            : 'Create an account or sign in to track your Arena Score, tier progression, and badges.'}
        </p>
        {onOpenAuth && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn--sm btn--primary"
              style={{ minHeight: 40 }}
              onClick={() => onOpenAuth('login')}
            >
              {isAr ? 'تسجيل الدخول' : 'Sign In'}
            </button>
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 40 }}
              onClick={() => onOpenAuth('register')}
            >
              {isAr ? 'إنشاء حساب' : 'Sign Up'}
            </button>
          </div>
        )}
      </div>
    );
  }

  if (error || !summary) {
    return <div className="alert-box alert-box--error">{error || (isAr ? 'الخدمة غير متاحة حالياً.' : 'Unavailable right now.')}</div>;
  }

  const activeProj =
    summary.official?.solvedCount > 0 ? summary.official : summary.developmentPreview || summary.official;
  const ceiling = summary.catalogCeiling || {
    publishedCount: 12,
    easyCount: 7,
    mediumCount: 5,
    hardCount: 0,
    totalCeiling: 182,
  };
  const arenaStats = summary.arenaStats || {
    solvedCount: activeProj?.solvedCount || 0,
    totalEligible: ceiling.publishedCount || 12,
  };
  const learnerName = profileIdentity?.displayName || summary.principal?.displayName || (isAr ? 'متعلّم' : 'Learner');
  const learnerAvatar = profileIdentity?.avatarId || summary.principal?.avatarId || 'simo-owl';
  const arenaAchievements = activeProj?.achievements || [];
  const arenaAchEarned = arenaAchievements.filter((a) => a.unlocked).length;
  const totalPlatformAch = summary.achievementCatalogMeta?.totalPlatform || 13;
  const scorePct =
    ceiling.totalCeiling > 0
      ? Math.min(100, Math.round(((activeProj?.arenaScore ?? 0) / ceiling.totalCeiling) * 100))
      : 0;

  return (
    <div className="ref-two-col">
      {/* Main Column */}
      <div className="ref-main">
        {mode === 'ranking' ? (
          <>
            {/* Unified Leaderboard Card — Inline Scope Pills + Learner Standing FIRST */}
            <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="arena-board-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.04rem', display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <Trophy size={17} style={{ color: 'var(--accent-signal)' }} />
                    <span>{isAr ? 'لوحة المتصدرين' : 'Leaderboard'}</span>
                  </h2>
                  <span className="badge badge--neutral" style={{ fontSize: '0.68rem' }}>
                    {isAr ? 'تصنيف موثّق' : 'Verified Ranking'}
                  </span>
                </div>

                <div
                  className="ref-seg-tabs arena-scope-tabs"
                  role="tablist"
                  aria-label={isAr ? 'نطاق لوحة المتصدرين' : 'Leaderboard scope'}
                >
                  {SCOPES.map((s) => {
                    const Icon = s.icon;
                    const active = scope === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`ref-seg-tab ${active ? 'is-active' : ''}`}
                        onClick={() => handleScopeSelect(s.id)}
                      >
                        <span className="ref-seg-tab-label">
                          <Icon size={13} />
                          <span>{isAr ? s.ar : s.en}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {scope === 'topic' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <label htmlFor="ranking-topic-select" style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>
                    {isAr ? 'الموضوع:' : 'Topic:'}
                  </label>
                  <select
                    id="ranking-topic-select"
                    className="input-field"
                    style={{ minHeight: 38, width: 'auto' }}
                    value={topic}
                    onChange={(e) => handleTopicSelect(e.target.value)}
                  >
                    {TOPIC_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {isAr ? t.ar : t.en}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Current Learner Standing Pinned FIRST Above the Fold */}
              <div className="ref-pinned-user-row">
                <div className="ref-pinned-user-start">
                  <span className="ref-pinned-rank" aria-label={isAr ? 'الترتيب الرسمي غير محدد بعد' : 'Official rank pending'}>
                    —
                  </span>
                  <ProfileAvatar avatarId={learnerAvatar} size={36} title={learnerName} />
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: '0.92rem', overflowWrap: 'anywhere' }}>
                      {learnerName}
                    </strong>
                    <span style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                      {isAr
                        ? `${activeProj?.tier?.labelAr || 'غير مصنّف'} • ${arenaStats.solvedCount}/${arenaStats.totalEligible} محلول`
                        : `${activeProj?.tier?.labelEn || 'Unranked'} • ${arenaStats.solvedCount}/${arenaStats.totalEligible} solved`}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className="ref-pinned-score">
                    {activeProj?.arenaScore ?? 0} / {ceiling.totalCeiling} pts
                  </span>
                </div>
              </div>

              {board?.entries?.length > 0 ? (
                <div className="ref-problem-table-wrap">
                  <table className="ref-problem-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>{isAr ? 'الاسم' : 'Display Name'}</th>
                        <th>{isAr ? 'المستوى' : 'Tier'}</th>
                        <th>{isAr ? 'نقاط التحدي' : 'Arena Score'}</th>
                        <th>{isAr ? 'المحلول' : 'Solved'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {board.entries.map((row) => (
                        <tr key={`${row.rank}-${row.displayName}`}>
                          <td className="ref-problem-num">{row.rank}</td>
                          <td><strong>{row.displayName}</strong></td>
                          <td><span className="badge badge--mono">{row.tier}</span></td>
                          <td className="ref-problem-num">{row.arenaScore}</td>
                          <td className="ref-problem-num">{row.solvedCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="arena-board-empty">
                  {isAr
                    ? 'لا يوجد متسابقون في لوحة المتصدرين العامة بعد. حلّ التحديات وفعّل خيار الظهور في المتصدرين من إعدادات ملفك لتكون من الأوائل.'
                    : 'No learners appear on the public leaderboard yet. Solve Arena challenges and enable leaderboard visibility in Profile Settings to be among the first.'}
                </div>
              )}
            </div>

            {/* Compact 5-Tier Crest Progression */}
            <RankTierCrestStrip
              tiers={activeProj?.tier?.tiers || []}
              currentTierId={activeProj?.tier?.tier || 'unranked'}
              lang={lang}
              compact={true}
            />

            {/* Collapsible Full Tier Gate Details */}
            <DisclosureAccordion
              title={isAr ? 'تفاصيل متطلبات كل مستوى' : 'All Rank Tier Requirements'}
              subtitle={isAr ? 'شروط شفافة ومقفلة حتى يتوفر محتواها الرسمي' : 'Transparent milestone gates'}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))',
                  gap: 10,
                }}
              >
                {(activeProj?.tier?.tiers || []).map((t) => (
                  <div
                    key={t.id}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      padding: 12,
                      background: t.unlocked ? 'var(--brand-primary-soft)' : 'var(--bg-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      fontSize: '0.78rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong>{isAr ? t.labelAr : t.labelEn}</strong>
                      {t.unlocked ? (
                        <span className="badge badge--push">{isAr ? 'مفتوح' : 'Unlocked'}</span>
                      ) : t.locked || t.reserved ? (
                        <span className="badge badge--neutral" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Lock size={11} />
                          <span>{t.reserved ? (isAr ? 'محجوز' : 'Reserved') : (isAr ? 'مقفل' : 'Locked')}</span>
                        </span>
                      ) : (
                        <span className="badge badge--predict">{isAr ? 'قيد التقدّم' : 'In Progress'}</span>
                      )}
                    </div>
                    {(t.lockReasonAr || t.lockReasonEn) && (
                      <div style={{ color: 'var(--ink-muted)', fontSize: '0.73rem' }}>
                        {isAr ? t.lockReasonAr : t.lockReasonEn}
                      </div>
                    )}
                    {(t.requirements || []).map((req) => (
                      <div key={req.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ color: req.met ? 'var(--state-push)' : 'var(--ink-secondary)' }}>
                          {isAr ? req.ar : req.en}
                        </span>
                        <span className="ref-ratio">
                          {req.current}/{req.target}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </DisclosureAccordion>
          </>
        ) : (
          /* mode === 'profile': Read-Only Competitive Identity & Privacy Summary */
          <>
            <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '1.02rem', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <User size={17} style={{ color: 'var(--brand-primary)' }} />
                  <span>
                    {isAr ? 'الهوية التنافسية وتفضيلات الظهور' : 'Competitive Identity & Privacy'}
                  </span>
                </h2>
                {onOpenProfileTab && (
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    style={{ minHeight: 38 }}
                    onClick={() => onOpenProfileTab('settings')}
                  >
                    <Settings size={14} />
                    <span>
                      {isAr ? 'تعديل في الإعدادات' : 'Edit in Settings'}
                    </span>
                  </button>
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))',
                  gap: 10,
                  fontSize: '0.82rem',
                }}
              >
                <div style={{ padding: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'الاسم المعروض' : 'Display Name'}
                  </div>
                  <strong style={{ display: 'block', marginTop: 3 }}>{learnerName}</strong>
                </div>
                <div style={{ padding: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'اسم الشهادة' : 'Certificate Name'}
                  </div>
                  <strong style={{ display: 'block', marginTop: 3 }}>
                    {profileData?.profile?.hasCustomCertificateName
                      ? profileData.profile.certificateDisplayName
                      : isAr
                      ? `يطابق الاسم المعروض`
                      : `Matches display name`}
                  </strong>
                </div>
                <div style={{ padding: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'الظهور في المتصدرين' : 'Public Leaderboard'}
                  </div>
                  <strong style={{ display: 'block', marginTop: 3 }}>
                    {profileData?.profile?.publicRankingOptIn ?? summary.preferences?.publicRankingOptIn
                      ? isAr
                        ? 'ظاهر في المتصدرين'
                        : 'Visible on leaderboard'
                      : isAr
                      ? 'خاص (غير معروض)'
                      : 'Private (hidden)'}
                  </strong>
                </div>
                <div style={{ padding: 11, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'ظهور ملف الساحة' : 'Profile Visibility'}
                  </div>
                  <strong style={{ display: 'block', marginTop: 3 }}>
                    {profileData?.profile?.profileVisible ?? summary.preferences?.profileVisible
                      ? isAr
                        ? 'عام'
                        : 'Visible'
                      : isAr
                      ? 'خاص'
                      : 'Private'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Difficulty & Localized Topic Coverage */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))',
                gap: 14,
              }}
            >
              <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong style={{ fontSize: '0.94rem' }}>
                  {isAr ? 'توزيع الصعوبة (WAS)' : 'Difficulty Breakdown (WAS)'}
                </strong>
                {[
                  { key: 'Easy', count: activeProj?.difficultyCounts?.Easy || 0, cap: ceiling.easyCount, sub: activeProj?.subscores?.Easy || 0, maxSub: ceiling.sEasy, cls: 'is-done' },
                  { key: 'Medium', count: activeProj?.difficultyCounts?.Medium || 0, cap: ceiling.mediumCount, sub: activeProj?.subscores?.Medium || 0, maxSub: ceiling.sMedium, cls: 'is-signal' },
                  { key: 'Hard', count: activeProj?.difficultyCounts?.Hard || 0, cap: ceiling.hardCount, sub: activeProj?.subscores?.Hard || 0, maxSub: ceiling.sHard, cls: '' },
                ]
                  .filter((row) => row.cap > 0)
                  .map((row) => {
                    const pct = row.cap > 0 ? Math.min(100, Math.round((row.count / row.cap) * 100)) : 0;
                    return (
                      <div key={row.key} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', gap: 8 }}>
                          <DifficultySignal difficulty={row.key} lang={lang} />
                          <span className="ref-ratio">
                            {row.count}/{row.cap} • {row.sub}/{row.maxSub} pts
                          </span>
                        </div>
                        <div className="ref-slim-bar">
                          <div className={`ref-slim-bar-fill ${row.cls}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                {ceiling.hardCount === 0 && (
                  <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    {isAr
                      ? 'تحديات المستوى الصعب (Hard) غير متاحة في الكتالوج الأولي بعد.'
                      : 'Hard challenges are not yet published in the initial catalog.'}
                  </span>
                )}
              </div>

              <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong style={{ fontSize: '0.94rem' }}>
                  {isAr ? 'تغطية المواضيع' : 'Topic Coverage'}
                </strong>
                {(activeProj?.topicsCovered || []).length === 0 ? (
                  <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                    {isAr ? 'لم تُغطَّ مواضيع بعد.' : 'No topics covered yet.'}
                  </span>
                ) : (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(activeProj.topicsCovered || []).map((t) => (
                      <span key={t} className="badge badge--neutral">
                        {getArenaTopicLabel(t, isAr)}{' '}
                        <bdi dir="ltr" className="font-mono">
                          ({activeProj.topicCounts?.[t] || 0})
                        </bdi>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {profileData?.recentEvents?.length > 0 && (
              <div className="panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: '0.94rem' }}>
                  {isAr ? 'سجل أحداث النقاط' : 'Score Events Log'}
                </strong>
                {profileData.recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                      fontSize: '0.78rem',
                      padding: 10,
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <span className="font-mono" dir="ltr">{ev.problemSlug} (v{ev.problemVersion})</span>
                    <span className="ref-ratio">
                      {ev.difficulty} • α={ev.alpha} • +{ev.effectiveCredit} •{' '}
                      {ev.evidenceTier === 'tier3_verified'
                        ? isAr
                          ? 'موثّق'
                          : 'Verified'
                        : isAr
                        ? 'معاينة'
                        : 'Preview'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Streamlined Sticky Side Rail */}
      <aside className="ref-rail" aria-label={isAr ? 'ملخص نقاط الساحة' : 'Ranking summary'}>
        <div className="panel ref-rail-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <ProfileAvatar avatarId={learnerAvatar} size={42} title={learnerName} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ fontSize: '0.94rem', display: 'block', overflowWrap: 'anywhere' }}>
                {learnerName}
              </strong>
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                {isAr ? activeProj?.tier?.labelAr : activeProj?.tier?.labelEn}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.79rem' }}>
              <span style={{ color: 'var(--ink-secondary)' }}>
                {isAr ? 'نقاط التحدي' : 'Arena Score'}
              </span>
              <strong className="ref-ratio">
                {activeProj?.arenaScore ?? 0} / {ceiling.totalCeiling}
              </strong>
            </div>
            <div className="ref-slim-bar">
              <div className="ref-slim-bar-fill is-signal" style={{ width: `${scorePct}%` }} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, fontSize: '0.75rem' }}>
            <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
              <div style={{ color: 'var(--ink-muted)' }}>{isAr ? 'المحلول' : 'Solved'}</div>
              <strong className="font-mono" style={{ fontSize: '0.98rem' }} dir="ltr">
                {arenaStats.solvedCount}/{arenaStats.totalEligible}
              </strong>
            </div>
            <div style={{ padding: 8, borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)' }}>
              <div style={{ color: 'var(--ink-muted)' }}>{isAr ? 'خبرة موثّقة' : 'Verified XP'}</div>
              <strong className="font-mono" style={{ fontSize: '0.98rem' }} dir="ltr">
                {summary.official?.verifiedXp ?? 0}
              </strong>
            </div>
          </div>

          {onOpenProfileTab && (
            <button
              type="button"
              className="btn btn--sm btn--subtle"
              style={{ minHeight: 38, width: '100%' }}
              onClick={() => onOpenProfileTab('overview')}
            >
              <User size={14} />
              <span>{isAr ? 'ملفي الشخصي' : 'Main Profile'}</span>
            </button>
          )}
        </div>

        {/* Arena Badges — Visible Above the Fold */}
        <div className="panel ref-rail-card">
          <div className="ref-rail-card-head">
            <h3 className="ref-rail-card-title">
              <Award size={16} style={{ color: 'var(--accent-signal)' }} />
              <span>
                {isAr
                  ? `إنجازات الساحة (${arenaAchEarned}/${arenaAchievements.length})`
                  : `Badges (${arenaAchEarned}/${arenaAchievements.length})`}
              </span>
            </h3>
            {onOpenProfileTab && (
              <button
                type="button"
                className="ref-rail-link"
                onClick={() => onOpenProfileTab('achievements')}
              >
                {isAr ? `الكل (${totalPlatformAch})` : `All (${totalPlatformAch})`}
              </button>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {arenaAchievements.map((ach) => (
              <div
                key={ach.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 9px',
                  borderRadius: 'var(--radius-sm)',
                  background: ach.unlocked ? 'var(--brand-primary-soft)' : 'var(--bg-subtle)',
                  fontSize: '0.76rem',
                }}
              >
                {ach.unlocked ? (
                  <CheckCircle2 size={13} style={{ color: 'var(--state-push)', flexShrink: 0 }} />
                ) : (
                  <Lock size={12} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                )}
                <span style={{ overflowWrap: 'anywhere', fontWeight: ach.unlocked ? 700 : 500 }}>
                  {isAr ? ach.titleAr : ach.titleEn}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Single Consolidated Collapsible Scoring & Policy Explainer */}
        <DisclosureAccordion
          title={isAr ? 'كيف تُحسب نقاط التحدي؟' : 'How Scoring Works'}
          defaultOpen={false}
        >
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--ink-secondary)', lineHeight: 1.6 }}>
            {isAr
              ? 'نقاط التحدي (Arena Score) تقيس إنجازك في حل التحديات، وتُحتسب مرة واحدة لكل تحدٍ مقبول دون خصم على المحاولات الفاشلة.'
              : 'Arena Score measures your problem-solving achievement, awarded once per accepted challenge with zero penalty for failed attempts.'}
          </p>
          <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
            {isAr
              ? 'سيتم تفعيل التصنيف التنافسي المباشر عند إطلاق المسابقات الحية.'
              : 'Live competitive ratings will activate when real-time contests launch.'}
          </p>
        </DisclosureAccordion>
      </aside>
    </div>
  );
}
