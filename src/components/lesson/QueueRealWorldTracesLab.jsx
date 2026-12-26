import { useState } from 'react';
import { HOT_POTATO_TRACE_PRESETS } from '../../data/queueCurriculumData';

const SPOOLER_STEPS = [
  { job: 'Report.pdf', actionAr: 'دخول Report.pdf إلى طابور الطباعة', actionEn: 'Enqueue Report.pdf', queue: ['Report.pdf'] },
  { job: 'Invoice.pdf', actionAr: 'دخول Invoice.pdf خلفها', actionEn: 'Enqueue Invoice.pdf behind it', queue: ['Report.pdf', 'Invoice.pdf'] },
  { job: 'Slides.pptx', actionAr: 'دخول Slides.pptx في Rear', actionEn: 'Enqueue Slides.pptx at Rear', queue: ['Report.pdf', 'Invoice.pdf', 'Slides.pptx'] },
  { job: 'Print 1', actionAr: 'الطابعة تسحب أول ملف: Report.pdf', actionEn: 'Printer dequeues Report.pdf first', queue: ['Invoice.pdf', 'Slides.pptx'] },
  { job: 'Print 2', actionAr: 'ثم تسحب Invoice.pdf بعده بالعدل', actionEn: 'Then dequeues Invoice.pdf fairly', queue: ['Slides.pptx'] },
];

const BFS_STEPS = [
  { node: 'A', actionAr: 'نبدأ بالعقدة A في الطابور', actionEn: 'Start with root A in Queue', queue: ['A'], visited: [] },
  { node: 'B,C', actionAr: 'نخرج A ونُضيف أبناءها B و C', actionEn: 'Dequeue A, enqueue neighbors B & C', queue: ['B', 'C'], visited: ['A'] },
  { node: 'D,E', actionAr: 'نخرج B ونُضيف أبناءها D و E', actionEn: 'Dequeue B, enqueue neighbors D & E', queue: ['C', 'D', 'E'], visited: ['A', 'B'] },
  { node: 'F', actionAr: 'نخرج C ونُضيف ابنها F — زيارة مستوىً تلو مستوى!', actionEn: 'Dequeue C, enqueue F — level by level!', queue: ['D', 'E', 'F'], visited: ['A', 'B', 'C'] },
];

/**
 * Interactive real-world Queue trace lab supporting Hot Potato, Print Spooler, and BFS.
 * Accepts `lockedTab` (e.g., "hotpotato" in Lesson 15) to focus on a single trace.
 */
export function QueueRealWorldTracesLab({ lang = 'ar', lockedTab = null }) {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState(lockedTab || 'hotpotato');
  const [presetId, setPresetId] = useState(HOT_POTATO_TRACE_PRESETS[0].id);
  const [stepIdx, setStepIdx] = useState(0);

  const activeTab = lockedTab || tab;
  const preset =
    HOT_POTATO_TRACE_PRESETS.find((p) => p.id === presetId) || HOT_POTATO_TRACE_PRESETS[0];

  const activeSteps =
    activeTab === 'hotpotato'
      ? preset.steps
      : activeTab === 'spooler'
      ? SPOOLER_STEPS
      : BFS_STEPS;

  const clampedIdx = Math.min(stepIdx, activeSteps.length - 1);
  const current = activeSteps[clampedIdx];

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setStepIdx(0);
  };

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
          {[
            { id: 'hotpotato', ar: 'البطاطا الساخنة', en: 'Hot Potato' },
            { id: 'spooler', ar: 'طابور الطباعة', en: 'Print Spooler' },
            { id: 'bfs', ar: 'البحث BFS', en: 'BFS Levels' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`btn btn--sm ${activeTab === item.id ? 'btn--primary' : 'btn--ghost'}`}
              onClick={() => handleTabChange(item.id)}
            >
              {isAr ? item.ar : item.en}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'hotpotato' && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {HOT_POTATO_TRACE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`btn btn--sm ${presetId === p.id ? 'btn--signal' : 'btn'}`}
              onClick={() => {
                setPresetId(p.id);
                setStepIdx(0);
              }}
            >
              {isAr ? p.labelAr : p.labelEn}
            </button>
          ))}
        </div>
      )}

      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
        {isAr ? current.actionAr : current.actionEn}
      </div>

      <div
        dir="ltr"
        style={{
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
          alignItems: 'center',
          padding: '8px 10px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-subtle)',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.78rem',
        }}
      >
        <span style={{ color: 'var(--ink-muted)', fontWeight: 700 }}>FRONT →</span>
        {current.queue.map((item, i) => (
          <span
            key={`${item}-${i}`}
            className={`badge badge--mono ${i === 0 ? 'badge--brand' : ''}`}
          >
            {item}
          </span>
        ))}
        <span style={{ color: 'var(--ink-muted)', fontWeight: 700 }}>← REAR</span>
      </div>

      {activeTab === 'bfs' && current.visited && (
        <div dir="ltr" style={{ fontSize: '0.76rem', fontFamily: 'var(--font-mono)', color: 'var(--state-push)' }}>
          visited: [{current.visited.join(', ')}]
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontFamily: 'var(--font-mono)' }}>
          {isAr ? `خطوة ${clampedIdx + 1}/${activeSteps.length}` : `Step ${clampedIdx + 1}/${activeSteps.length}`}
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
            disabled={clampedIdx >= activeSteps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(activeSteps.length - 1, i + 1))}
          >
            {isAr ? 'التالي' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
