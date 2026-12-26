import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Binary, Cpu, Redo2, Undo2 } from 'lucide-react';
import { CodeToken } from '../ui/CodeToken';
import { BRACKET_TRACE_PRESETS } from '../../data/stackCurriculumData';

/**
 * Interactive traces for real-world Stack applications:
 * Balanced Brackets, Undo/Redo, Decimal-to-Binary, and Call Stack frames.
 */
export function RealWorldTracesLab({ lang = 'ar', defaultTab = 'brackets', lockedTab = null }) {
  const isAr = lang === 'ar';
  const [tabState, setTabState] = useState(lockedTab || defaultTab);
  const tab = lockedTab || tabState;

  const [presetId, setPresetId] = useState('valid');
  const [bracketStep, setBracketStep] = useState(0);
  const activePreset = BRACKET_TRACE_PRESETS.find((p) => p.id === presetId) || BRACKET_TRACE_PRESETS[0];
  const activeBracketFrame = activePreset.steps[Math.min(bracketStep, activePreset.steps.length - 1)];

  const ACTIONS = isAr
    ? ['كتابة "مرحباً"', 'تلوين الخط', 'إضافة عنوان', 'إدراج كود']
    : ['Type "Hello"', 'Bold Text', 'Add Heading', 'Insert Code'];
  const [undoStack, setUndoStack] = useState([ACTIONS[0]]);
  const [redoStack, setRedoStack] = useState([]);
  const [actionIdx, setActionIdx] = useState(1);

  const [decimalNum, setDecimalNum] = useState(13);
  const [binStepIdx, setBinStepIdx] = useState(0);
  const binaryTrace = useMemo(() => {
    const n = Math.max(1, Math.min(255, Number(decimalNum) || 13));
    const frames = [];
    const stack = [];
    let cur = n;
    while (cur > 0) {
      const rem = cur % 2;
      const nextQ = Math.floor(cur / 2);
      stack.push(rem);
      frames.push({
        phase: 'divide',
        descAr: `${cur} ÷ 2 = ${nextQ} والباقي ${rem} → push(${rem})`,
        descEn: `${cur} / 2 = ${nextQ} rem ${rem} → push(${rem})`,
        stack: [...stack],
        out: '',
      });
      cur = nextQ;
    }
    let out = '';
    const popStack = [...stack];
    while (popStack.length > 0) {
      const bit = popStack.pop();
      out += String(bit);
      frames.push({
        phase: 'pop',
        descAr: `pop() → ${bit} (يُضاف للنتيجة: ${out})`,
        descEn: `pop() → ${bit} (output: ${out})`,
        stack: [...popStack],
        out,
      });
    }
    return frames;
  }, [decimalNum]);
  const activeBinFrame = binaryTrace[Math.min(binStepIdx, binaryTrace.length - 1)] || binaryTrace[0];

  const [callStepIdx, setCallStepIdx] = useState(0);
  const CALL_FRAMES_TRACE = useMemo(
    () => [
      {
        actionAr: 'نداء factorial(3) → حجز Frame عند 0xFF00',
        actionEn: 'Call factorial(3) → push Frame at 0xFF00',
        frames: [{ fn: 'factorial(3)', addr: '0xFF00', local: 'n = 3', retAddr: 'main()', status: 'waiting' }],
      },
      {
        actionAr: 'نداء factorial(2) → حجز Frame فوقه عند 0xFEC0',
        actionEn: 'Call factorial(2) → push Frame at 0xFEC0',
        frames: [
          { fn: 'factorial(2)', addr: '0xFEC0', local: 'n = 2', retAddr: '0xFF00', status: 'waiting' },
          { fn: 'factorial(3)', addr: '0xFF00', local: 'n = 3', retAddr: 'main()', status: 'waiting' },
        ],
      },
      {
        actionAr: 'نداء factorial(1) → حالة الأساس، ترجع 1',
        actionEn: 'Call factorial(1) → Base Case, returns 1',
        frames: [
          { fn: 'factorial(1)', addr: '0xFE80', local: 'n = 1', retAddr: '0xFEC0', status: 'returning (1)' },
          { fn: 'factorial(2)', addr: '0xFEC0', local: 'n = 2', retAddr: '0xFF00', status: 'waiting' },
          { fn: 'factorial(3)', addr: '0xFF00', local: 'n = 3', retAddr: 'main()', status: 'waiting' },
        ],
      },
      {
        actionAr: 'حذف Frame(1) بـ pop ← factorial(2) تحسب 2 × 1 = 2',
        actionEn: 'Pop Frame(1) ← factorial(2) computes 2 * 1 = 2',
        frames: [
          { fn: 'factorial(2)', addr: '0xFEC0', local: 'n = 2', retAddr: '0xFF00', status: 'returning (2)' },
          { fn: 'factorial(3)', addr: '0xFF00', local: 'n = 3', retAddr: 'main()', status: 'waiting' },
        ],
      },
      {
        actionAr: 'حذف Frame(2) بـ pop ← factorial(3) تحسب 3 × 2 = 6!',
        actionEn: 'Pop Frame(2) ← factorial(3) computes 3 * 2 = 6!',
        frames: [{ fn: 'factorial(3)', addr: '0xFF00', local: 'n = 3', retAddr: 'main()', status: 'returning (6)' }],
      },
    ],
    []
  );
  const activeCallState = CALL_FRAMES_TRACE[callStepIdx];

  const NextIcon = isAr ? ArrowLeft : ArrowRight;
  const PrevIcon = isAr ? ArrowRight : ArrowLeft;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {!lockedTab && (
        <div className="segmented-control" style={{ flexWrap: 'wrap' }}>
          {[
            { id: 'brackets', ar: 'الأقواس المتوازنة', en: 'Brackets' },
            { id: 'undo', ar: 'Undo / Redo', en: 'Undo / Redo' },
            { id: 'binary', ar: 'عشري → ثنائي', en: 'Dec → Binary' },
            { id: 'callstack', ar: 'Call Stack (الذاكرة)', en: 'Call Stack' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`segmented-btn ${tab === item.id ? 'is-active' : ''}`}
              onClick={() => setTabState(item.id)}
            >
              {isAr ? item.ar : item.en}
            </button>
          ))}
        </div>
      )}

      {tab === 'brackets' && (
        <div className="viz-stage-wrap">
          <div className="viz-stage-header">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {BRACKET_TRACE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip-btn font-mono ${presetId === p.id ? 'is-active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                  onClick={() => {
                    setPresetId(p.id);
                    setBracketStep(0);
                  }}
                >
                  {p.expr}
                </button>
              ))}
            </div>
            <span className="badge badge--mono">{bracketStep} / {activePreset.steps.length - 1}</span>
          </div>

          <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
            <div className="array-cells-row" dir="ltr">
              {activePreset.expr.split('').map((ch, idx) => (
                <div
                  key={`${ch}-${idx}`}
                  className={`array-cell-box ${bracketStep === idx + 1 ? 'is-compare' : ''}`}
                  style={{ width: 38, height: 38 }}
                >
                  {ch}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="btn btn--sm" disabled={bracketStep <= 0} onClick={() => setBracketStep((s) => Math.max(0, s - 1))}>
                <PrevIcon size={13} />
              </button>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                disabled={bracketStep >= activePreset.steps.length - 1}
                onClick={() => setBracketStep((s) => Math.min(activePreset.steps.length - 1, s + 1))}
              >
                <span>{isAr ? 'الخطوة التالية' : 'Next Char'}</span>
                <NextIcon size={13} />
              </button>
            </div>

            <div className="stack-chamber" style={{ minHeight: 110, maxWidth: 260 }}>
              <AnimatePresence mode="popLayout" initial={false}>
                {[...activeBracketFrame.stack].reverse().map((sym, i) => (
                  <motion.div
                    key={`br-${i}-${sym}`}
                    layout
                    initial={{ opacity: 0, y: -32 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -36 }}
                    className={`stack-slot ${i === 0 ? 'is-top' : ''}`}
                  >
                    <strong className="font-mono">{sym}</strong>
                    {i === 0 && <span className="badge badge--mono">TOP</span>}
                  </motion.div>
                ))}
              </AnimatePresence>
              {activeBracketFrame.stack.length === 0 && (
                <span style={{ color: 'var(--ink-muted)', fontSize: '0.8rem', textAlign: 'center' }}>Stack []</span>
              )}
            </div>

            <div
              className={`alert-box ${
                activeBracketFrame.status === 'error'
                  ? 'alert-box--error'
                  : activeBracketFrame.status === 'valid'
                  ? 'alert-box--success'
                  : 'alert-box--info'
              }`}
              style={{ width: '100%' }}
            >
              <span style={{ fontSize: '0.82rem' }}>{isAr ? activeBracketFrame.actionAr : activeBracketFrame.actionEn}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'undo' && (
        <div className="viz-stage-wrap">
          <div className="viz-stage-header">
            <strong style={{ fontSize: '0.82rem' }}>{isAr ? 'مكدّسان متعاونان: Undo / Redo' : 'Cooperating Stacks: Undo / Redo'}</strong>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn--sm btn--push"
                onClick={() => {
                  const act = ACTIONS[actionIdx % ACTIONS.length];
                  setUndoStack((prev) => [...prev, act]);
                  setRedoStack([]);
                  setActionIdx((i) => i + 1);
                }}
              >
                <span>{isAr ? '+ إجراء جديد' : '+ Do Action'}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--pop"
                disabled={undoStack.length === 0}
                onClick={() => {
                  const popped = undoStack[undoStack.length - 1];
                  setUndoStack((prev) => prev.slice(0, -1));
                  setRedoStack((prev) => [...prev, popped]);
                }}
              >
                <Undo2 size={13} />
                <span>Undo</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--peek"
                disabled={redoStack.length === 0}
                onClick={() => {
                  const popped = redoStack[redoStack.length - 1];
                  setRedoStack((prev) => prev.slice(0, -1));
                  setUndoStack((prev) => [...prev, popped]);
                }}
              >
                <Redo2 size={13} />
                <span>Redo</span>
              </button>
            </div>
          </div>

          <div className="viz-stage-canvas arabesque-stage">
            <div className="dual-stack-grid">
              <div className="stack-chamber" style={{ minHeight: 130 }}>
                <span className="badge badge--mono badge--push" style={{ alignSelf: 'center', marginBottom: 4 }}>
                  undoStack ({undoStack.length})
                </span>
                {[...undoStack].reverse().map((item, i) => (
                  <div key={`u-${i}-${item}`} className={`stack-slot ${i === 0 ? 'is-top' : ''}`}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{item}</span>
                  </div>
                ))}
              </div>
              <div className="stack-chamber" style={{ minHeight: 130 }}>
                <span className="badge badge--mono badge--pop" style={{ alignSelf: 'center', marginBottom: 4 }}>
                  redoStack ({redoStack.length})
                </span>
                {[...redoStack].reverse().map((item, i) => (
                  <div key={`r-${i}-${item}`} className={`stack-slot ${i === 0 ? 'is-top' : ''}`}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'binary' && (
        <div className="viz-stage-wrap">
          <div className="viz-stage-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Binary size={14} style={{ color: 'var(--brand-primary)' }} />
              <input
                type="number"
                min={1}
                max={255}
                className="input-field input-field--mono"
                style={{ width: 74, padding: '4px 8px' }}
                value={decimalNum}
                onChange={(e) => {
                  setDecimalNum(Math.max(1, Math.min(255, Number(e.target.value) || 1)));
                  setBinStepIdx(0);
                }}
              />
              <span className="badge badge--mono">{binStepIdx + 1} / {binaryTrace.length}</span>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn--sm" disabled={binStepIdx <= 0} onClick={() => setBinStepIdx((i) => Math.max(0, i - 1))}>
                <PrevIcon size={13} />
              </button>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                disabled={binStepIdx >= binaryTrace.length - 1}
                onClick={() => setBinStepIdx((i) => Math.min(binaryTrace.length - 1, i + 1))}
              >
                <span>{isAr ? 'الخطوة التالية' : 'Next Step'}</span>
                <NextIcon size={13} />
              </button>
            </div>
          </div>

          <div className="viz-stage-canvas arabesque-stage" style={{ gap: 12 }}>
            <div className="stack-chamber" style={{ minHeight: 125, maxWidth: 260 }}>
              {[...activeBinFrame.stack].reverse().map((bit, i) => (
                <div key={`b-${i}-${bit}`} className={`stack-slot ${i === 0 ? 'is-top' : ''}`}>
                  <strong className="font-mono">{bit}</strong>
                  <span className="badge badge--mono">{i === 0 ? 'TOP' : 'rem'}</span>
                </div>
              ))}
              {activeBinFrame.stack.length === 0 && (
                <span style={{ color: 'var(--ink-muted)', fontSize: '0.8rem', textAlign: 'center' }}>Stack []</span>
              )}
            </div>

            <div className="alert-box alert-box--info" style={{ width: '100%' }}>
              <span style={{ fontSize: '0.82rem' }}>{isAr ? activeBinFrame.descAr : activeBinFrame.descEn}</span>
            </div>
          </div>
        </div>
      )}

      {tab === 'callstack' && (
        <div className="viz-stage-wrap">
          <div className="viz-stage-header">
            <span className="badge badge--mono badge--brand">
              <Cpu size={12} />
              <span>factorial(3) CALL STACK</span>
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn--sm" disabled={callStepIdx <= 0} onClick={() => setCallStepIdx((i) => Math.max(0, i - 1))}>
                <PrevIcon size={13} />
              </button>
              <button
                type="button"
                className="btn btn--sm btn--primary"
                disabled={callStepIdx >= CALL_FRAMES_TRACE.length - 1}
                onClick={() => setCallStepIdx((i) => Math.min(CALL_FRAMES_TRACE.length - 1, i + 1))}
              >
                <span>{isAr ? 'تتبّع' : 'Step'}</span>
                <NextIcon size={13} />
              </button>
            </div>
          </div>

          <div className="viz-stage-canvas arabesque-stage" style={{ gap: 10 }}>
            <div className="stack-chamber" style={{ minHeight: 165, maxWidth: 360 }}>
              {activeCallState.frames.map((frame, i) => (
                <div key={frame.addr} className={`call-frame-card ${i === 0 ? 'is-top' : ''}`} dir="ltr">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong className="font-mono">{frame.fn}</strong>
                    <span className="ram-addr">{frame.addr}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', marginTop: 4 }}>
                    <span className="font-mono">{frame.local}</span>
                    <span className="font-mono">ret: {frame.retAddr}</span>
                    <CodeToken tone={frame.status.startsWith('returning') ? 'signal' : 'brand'}>{frame.status}</CodeToken>
                  </div>
                </div>
              ))}
            </div>

            <div className="alert-box alert-box--info" style={{ width: '100%' }}>
              <span style={{ fontSize: '0.8rem' }}>{isAr ? activeCallState.actionAr : activeCallState.actionEn}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
