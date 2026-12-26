import { Check, Lock, Sparkles } from 'lucide-react';

const DEFAULT_ORDER = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];

const PALETTE = {
  bronze: { fill: '#b8763e', soft: 'rgba(184, 118, 62, 0.16)' },
  silver: { fill: '#7f8ea0', soft: 'rgba(127, 142, 160, 0.18)' },
  gold: { fill: '#c88224', soft: 'rgba(200, 130, 36, 0.18)' },
  platinum: { fill: '#0f5257', soft: 'rgba(15, 82, 87, 0.18)' },
  diamond: { fill: '#6342a8', soft: 'rgba(99, 66, 168, 0.16)' },
};

export function RankTierCrestStrip({
  tiers = [],
  currentTierId = 'unranked',
  lang = 'ar',
  compact = true,
}) {
  const isAr = lang === 'ar';
  const sorted = [...tiers].sort(
    (a, b) => DEFAULT_ORDER.indexOf(a.id) - DEFAULT_ORDER.indexOf(b.id)
  );
  const focalTier =
    sorted.find((t) => !t.unlocked && !t.reserved && !t.locked) ||
    sorted.find((t) => t.id === currentTierId) ||
    sorted.find((t) => !t.unlocked) ||
    sorted[0];

  const caption = focalTier
    ? focalTier.lockReasonAr || focalTier.lockReasonEn
      ? isAr
        ? `${focalTier.labelAr}: ${focalTier.lockReasonAr}`
        : `${focalTier.labelEn}: ${focalTier.lockReasonEn}`
      : (focalTier.requirements || []).length > 0
      ? isAr
        ? `التالي (${focalTier.labelAr}): ${focalTier.requirements
            .map((r) => `${r.ar} ${r.current}/${r.target}`)
            .join(' • ')}`
        : `Next (${focalTier.labelEn}): ${focalTier.requirements
            .map((r) => `${r.en} ${r.current}/${r.target}`)
            .join(' • ')}`
      : isAr
      ? focalTier.labelAr
      : focalTier.labelEn
    : isAr
    ? 'حل تحدياً موثّقاً لفتح المستوى البرونزي.'
    : 'Solve an authoritative challenge to unlock Bronze.';

  return (
    <div className={`ref-crest-panel panel ${compact ? 'is-compact' : ''}`}>
      <div className="ref-crest-strip" role="list" aria-label={isAr ? 'سلّم مستويات الساحة' : 'Arena rank tier ladder'}>
        {sorted.map((t) => {
          const isFocal = focalTier?.id === t.id;
          const colors = PALETTE[t.id] || PALETTE.bronze;
          const size = compact ? (isFocal ? 48 : 38) : (isFocal ? 56 : 44);
          const fill = t.unlocked ? colors.fill : isFocal ? 'var(--brand-primary)' : 'var(--bg-inset)';
          const stroke = t.unlocked
            ? colors.fill
            : isFocal
            ? 'var(--brand-primary)'
            : 'var(--border-strong)';
          return (
            <div
              key={t.id}
              role="listitem"
              className={`ref-crest-item ${t.unlocked ? 'is-unlocked' : ''} ${isFocal ? 'is-focal' : ''}`}
            >
              <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    d="M24 4L40 10.5V23C40 33.2 32.8 40.6 24 44C15.2 40.6 8 33.2 8 23V10.5L24 4Z"
                    fill={t.unlocked ? fill : colors.soft}
                    stroke={stroke}
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                  />
                </svg>
                <span
                  style={{
                    position: 'absolute',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: t.unlocked ? '#ffffff' : isFocal ? 'var(--brand-primary)' : 'var(--ink-muted)',
                  }}
                >
                  {t.unlocked ? (
                    <Check size={compact ? 17 : 20} strokeWidth={2.8} />
                  ) : t.reserved ? (
                    <Sparkles size={compact ? 14 : 17} />
                  ) : (
                    <Lock size={compact ? 14 : 17} />
                  )}
                </span>
              </div>
              <span className="ref-crest-name">{isAr ? t.labelAr : t.labelEn}</span>
            </div>
          );
        })}
      </div>
      <p className="ref-crest-caption">{caption}</p>
    </div>
  );
}
