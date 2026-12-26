const META = {
  Easy: { lit: 1, cls: 'ref-diff-signal--easy', ar: 'سهل', en: 'Easy' },
  Medium: { lit: 2, cls: 'ref-diff-signal--medium', ar: 'متوسط', en: 'Medium' },
  Hard: { lit: 3, cls: 'ref-diff-signal--hard', ar: 'صعب', en: 'Hard' },
};

export function DifficultySignal({ difficulty = 'Easy', lang = 'ar', showLabel = true }) {
  const m = META[difficulty] || META.Easy;
  const label = lang === 'ar' ? m.ar : m.en;
  return (
    <span className={`ref-diff-signal ${m.cls}`} title={`${m.en} (${label})`}>
      <span className="ref-diff-bars" aria-hidden="true">
        <span className={`ref-diff-bar ${m.lit >= 1 ? 'is-lit' : ''}`} />
        <span className={`ref-diff-bar ${m.lit >= 2 ? 'is-lit' : ''}`} />
        <span className={`ref-diff-bar ${m.lit >= 3 ? 'is-lit' : ''}`} />
      </span>
      {showLabel && <span>{label}</span>}
    </span>
  );
}
