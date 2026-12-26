import { useState } from 'react';
import { BS_TRACE_PRESETS } from '../../data/binarySearchCurriculumData';

/**
 * Interactive trace viewer for Binary Search patterns:
 * Exact Match, First Occurrence (Lower Bound), and First Bad Version.
 */
export function BinarySearchRealWorldTracesLab({ lang = 'ar', lockedTab = null }) {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState(lockedTab || BS_TRACE_PRESETS[0].id);
  const [stepIdx, setStepIdx] = useState(0);

  const activeId = lockedTab || tab;
  const preset =
    BS_TRACE_PRESETS.find((p) => p.id === activeId) || BS_TRACE_PRESETS[0];
  const clampedIdx = Math.min(stepIdx, preset.steps.length - 1);
  const current = preset.steps[clampedIdx];

  return (
    <div
      style={{
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: 14,
        background: 'var(--bg-surface)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {!lockedTab && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {BS_TRACE_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`btn btn--sm ${activeId === item.id ? 'btn--primary' : 'btn--ghost'}`}
              onClick={() => {
                setTab(item.id);
                setStepIdx(0);
              }}
            >
              {isAr ? item.labelAr : item.labelEn}
            </button>
          ))}
        </div>
      )}

      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
        {isAr ? preset.descAr : preset.descEn}
      </div>

      <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
        {isAr ? current.actionAr : current.actionEn}
      </div>

      <div className="array-cells-row" dir="ltr">
        {preset.array.map((val, i) => {
          const dimmed = i < current.low || i > current.high;
          const isMid = i === current.mid;
          return (
            <div key={`bst-${i}`} className="array-cell-col">
              <div style={{ minHeight: 15, fontSize: '0.64rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {isMid ? 'MID' : ''}
              </div>
              <div
                className={`array-cell-box ${current.found && isMid ? 'is-found' : isMid ? 'is-compare' : dimmed ? 'is-dimmed' : ''}`}
                style={{ width: 38, height: 38, fontSize: '0.82rem' }}
              >
                {String(val)}
              </div>
              <span className="font-mono" style={{ fontSize: '0.64rem', color: 'var(--ink-muted)' }}>[{i}]</span>
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
          {isAr ? `خطوة ${clampedIdx + 1}/${preset.steps.length}` : `Step ${clampedIdx + 1}/${preset.steps.length}`}
        </span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="btn btn--sm"
            disabled={clampedIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
          >
            {isAr ? 'السابق' : 'Prev'}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={clampedIdx >= preset.steps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(preset.steps.length - 1, i + 1))}
          >
            {isAr ? 'التالي' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
