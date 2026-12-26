import { useState } from 'react';
import { Cpu, Database, Eraser } from 'lucide-react';
import { formatHexAddress } from '../../utils/formatters';
import { VirtualizedCellStrip } from '../ui/VirtualizedCellStrip';
import {
  countQueueLazySlots,
  countStackLazySlots,
  getQueueActiveIndexSet,
} from '../../engine/workspaceMemory';

const STACK_BASES = [0x1000, 0x2000, 0x4000];
const QUEUE_BASES = [0x2000, 0x3000, 0x5000];
const ARRAY_BASES = [0x3000, 0x4000, 0x6000];

/**
 * Live synchronized RAM / Heap / PCB Memory Inspector for the Workstation.
 */
export function WorkspaceMemoryPanel({
  placedType = 'stack',
  lang = 'ar',
  // Stack props
  stackValues = [],
  stackMemory = null,
  onChangeStackBacking,
  onChangeStackBase,
  onChangeStackStride,
  onChangeFixedCap,
  onClearStackLoitering,
  // Queue props
  queueMemory = null,
  onChangeQueueBacking,
  onChangeQueueBase,
  onChangeQueueStride,
  onClearQueueLoitering,
  // Array props
  arrayValues = [],
  arrayEvent = null,
  compareArrayInfo = null,
  arrayBaseAddr = 0x3000,
  arrayStride = 4,
  onChangeArrayBase,
  onChangeArrayStride,
  // CPU props
  cpuProcesses = [],
  cpuEvent = null,
}) {
  const isAr = lang === 'ar';
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (placedType === 'stack' && stackMemory) {
    const activeLen = stackValues.length;
    const topIdx = activeLen - 1;
    const lazyCount = countStackLazySlots(stackMemory, activeLen);
    const safeSelIdx = Math.max(0, Math.min(stackMemory.slots.length - 1, selectedIdx));
    const selAddr = stackMemory.baseAddr + safeSelIdx * stackMemory.elemBytes;
    const isLinked = stackMemory.backing === 'linked';

    return (
      <div className="ws-mem-panel" data-simo-target="ram-strip">
        <div className="ws-mem-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <Database size={14} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.84rem' }}>
              {isAr ? 'خريطة الذاكرة الحية (RAM / Heap)' : 'Live Memory Inspector (RAM / Heap)'}
            </strong>
            <span className={`badge badge--mono ${topIdx < 0 ? 'badge--error' : 'badge--predict'}`}>
              top = {topIdx}
            </span>
            {!isLinked && (
              <span className="badge badge--mono">
                cap = {stackMemory.backing === 'fixed' ? stackMemory.fixedCapacity : stackMemory.capacity}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--peek">Reads: {stackMemory.reads}</span>
            <span className="badge badge--mono badge--pop">Writes: {stackMemory.writes}</span>
            {stackMemory.copies > 0 && (
              <span className="badge badge--mono badge--brand">Copies: {stackMemory.copies}</span>
            )}
            {lazyCount > 0 && (
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                onClick={onClearStackLoitering}
              >
                <Eraser size={12} />
                <span>{isAr ? `مسح Loitering (${lazyCount})` : `Clear Loitering (${lazyCount})`}</span>
              </button>
            )}
          </div>
        </div>

        <div className="ws-mem-toolbar">
          <div className="segmented-control">
            {[
              { id: 'dynamic', ar: 'Dynamic Array', en: 'Dynamic' },
              { id: 'fixed', ar: 'Fixed Array', en: 'Fixed' },
              { id: 'linked', ar: 'Linked List', en: 'Linked' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-btn ${stackMemory.backing === opt.id ? 'is-active' : ''}`}
                style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                onClick={() => onChangeStackBacking?.(opt.id)}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>

          {!isLinked && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span className="ws-mem-label" dir="ltr">BASE:</span>
                {STACK_BASES.map((base) => (
                  <button
                    key={base}
                    type="button"
                    className={`chip-btn font-mono ${stackMemory.baseAddr === base ? 'is-active' : ''}`}
                    style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                    onClick={() => onChangeStackBase?.(base)}
                  >
                    {formatHexAddress(base)}
                  </button>
                ))}
              </div>

              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span className="ws-mem-label">{isAr ? 'الحجم:' : 'Stride:'}</span>
                {[4, 8].map((bytes) => (
                  <button
                    key={bytes}
                    type="button"
                    className={`chip-btn font-mono ${stackMemory.elemBytes === bytes ? 'is-active' : ''}`}
                    style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                    onClick={() => onChangeStackStride?.(bytes)}
                  >
                    {bytes}B
                  </button>
                ))}
              </div>

              {stackMemory.backing === 'fixed' && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                  <span>CAP:</span>
                  <input
                    type="number"
                    min={Math.max(3, activeLen)}
                    max={12}
                    className="input-field input-field--mono"
                    style={{ width: 50, padding: '2px 6px', fontSize: '0.72rem' }}
                    value={stackMemory.fixedCapacity}
                    onChange={(e) => onChangeFixedCap?.(Number(e.target.value) || 6)}
                  />
                </label>
              )}
            </div>
          )}
        </div>

        <div className="ws-mem-scroll" dir="ltr">
          {!isLinked ? (
            <div className="ram-strip" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
              {stackMemory.slots.map((val, idx) => {
                const isActive = idx < activeLen;
                const isTop = idx === topIdx;
                const isStale = !isActive && val !== null;
                const isSel = idx === safeSelIdx;
                const pulseCls =
                  stackMemory.lastPulse?.idx === idx
                    ? stackMemory.lastPulse.type === 'read'
                      ? 'is-read-pulse'
                      : 'is-write-pulse'
                    : '';
                const addr = formatHexAddress(stackMemory.baseAddr + idx * stackMemory.elemBytes);

                return (
                  <button
                    key={`ws-sram-${idx}`}
                    type="button"
                    className={`ram-cell ${isTop ? 'is-top' : isActive ? 'is-active' : isStale ? 'is-stale' : ''} ${pulseCls} ${isSel ? 'is-selected' : ''}`}
                    style={{ cursor: 'pointer', flexShrink: 0 }}
                    onClick={() => setSelectedIdx(idx)}
                  >
                    <span className="ram-addr">{addr}</span>
                    <strong className="ram-val">{val === null ? '∅' : String(val)}</strong>
                    <span className="ram-meta">
                      [{idx}] {isTop ? 'TOP' : isActive ? 'USED' : isStale ? 'LAZY' : 'FREE'}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="ll-chain" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
              <span className="badge badge--mono badge--predict" style={{ flexShrink: 0 }}>head</span>
              <span style={{ color: 'var(--ink-muted)', flexShrink: 0 }}>→</span>
              {stackMemory.heapNodes.length === 0 ? (
                <span className="badge badge--mono">None (Empty)</span>
              ) : (
                stackMemory.heapNodes.map((node, idx) => (
                  <div key={node.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <div className={`ll-node ${idx === 0 ? 'is-head' : ''}`}>
                      <span className="ram-addr">{node.addr}</span>
                      <strong className="font-mono" style={{ fontSize: '0.9rem' }}>
                        {String(node.val)} | next*
                      </strong>
                      <span className="ram-meta">
                        {idx === 0 ? 'TOP' : `→ ${stackMemory.heapNodes[idx + 1]?.addr || 'None'}`}
                      </span>
                    </div>
                    <span style={{ color: 'var(--ink-muted)' }}>→</span>
                  </div>
                ))
              )}
              {stackMemory.heapNodes.length > 0 && (
                <span className="badge badge--mono" style={{ flexShrink: 0 }}>None</span>
              )}
            </div>
          )}
        </div>

        <div className="ws-mem-footer">
          {!isLinked && (
            <code className="ws-mem-formula" dir="ltr">
              [{safeSelIdx}] = {formatHexAddress(stackMemory.baseAddr)} + ({safeSelIdx} × {stackMemory.elemBytes}) = {formatHexAddress(selAddr)}
            </code>
          )}
          <div className="ws-mem-diff">
            {isAr ? stackMemory.lastDiffAr : stackMemory.lastDiffEn}
          </div>
        </div>
      </div>
    );
  }

  if (placedType === 'queue' && queueMemory) {
    const activeSet = getQueueActiveIndexSet(queueMemory);
    const lazyCount = countQueueLazySlots(queueMemory);
    const rearIdx =
      queueMemory.count > 0
        ? (queueMemory.frontIdx + queueMemory.count - 1) % queueMemory.capacity
        : -1;
    const isLinked = queueMemory.backing === 'linked';
    const safeSelIdx = Math.max(0, Math.min(queueMemory.slots.length - 1, selectedIdx));
    const selAddr = queueMemory.baseAddr + safeSelIdx * queueMemory.elemBytes;

    return (
      <div className="ws-mem-panel" data-simo-target="ram-strip">
        <div className="ws-mem-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <Database size={14} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.84rem' }}>
              {isAr ? 'خريطة ذاكرة الطابور (Circular / Heap)' : 'Queue Memory Inspector (Circular / Heap)'}
            </strong>
            <span className="badge badge--mono badge--predict">front = {queueMemory.frontIdx}</span>
            <span className="badge badge--mono badge--push">rear = {rearIdx}</span>
            {!isLinked && <span className="badge badge--mono">cap = {queueMemory.capacity}</span>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="badge badge--mono badge--peek">Reads: {queueMemory.reads}</span>
            <span className="badge badge--mono badge--pop">Writes: {queueMemory.writes}</span>
            {queueMemory.copies > 0 && (
              <span className="badge badge--mono badge--brand">Copies: {queueMemory.copies}</span>
            )}
            {lazyCount > 0 && (
              <button
                type="button"
                className="btn btn--sm btn--subtle"
                style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                onClick={onClearQueueLoitering}
              >
                <Eraser size={12} />
                <span>{isAr ? `مسح Loitering (${lazyCount})` : `Clear Loitering (${lazyCount})`}</span>
              </button>
            )}
          </div>
        </div>

        <div className="ws-mem-toolbar">
          <div className="segmented-control">
            {[
              { id: 'circular', ar: 'Circular RAM', en: 'Circular RAM' },
              { id: 'linked', ar: 'Linked List', en: 'Linked' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-btn ${queueMemory.backing === opt.id ? 'is-active' : ''}`}
                style={{ padding: '4px 9px', fontSize: '0.74rem' }}
                onClick={() => onChangeQueueBacking?.(opt.id)}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>

          {!isLinked && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span className="ws-mem-label" dir="ltr">BASE:</span>
                {QUEUE_BASES.map((base) => (
                  <button
                    key={base}
                    type="button"
                    className={`chip-btn font-mono ${queueMemory.baseAddr === base ? 'is-active' : ''}`}
                    style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                    onClick={() => onChangeQueueBase?.(base)}
                  >
                    {formatHexAddress(base)}
                  </button>
                ))}
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span className="ws-mem-label">{isAr ? 'الحجم:' : 'Stride:'}</span>
                {[4, 8].map((bytes) => (
                  <button
                    key={bytes}
                    type="button"
                    className={`chip-btn font-mono ${queueMemory.elemBytes === bytes ? 'is-active' : ''}`}
                    style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                    onClick={() => onChangeQueueStride?.(bytes)}
                  >
                    {bytes}B
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="ws-mem-scroll" dir="ltr">
          {!isLinked ? (
            <div className="ram-strip" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
              {queueMemory.slots.map((val, idx) => {
                const isActive = activeSet.has(idx);
                const isFront = queueMemory.count > 0 && idx === queueMemory.frontIdx;
                const isRear = queueMemory.count > 0 && idx === rearIdx;
                const isStale = !isActive && val !== null;
                const pulseCls =
                  queueMemory.lastPulse?.idx === idx
                    ? queueMemory.lastPulse.type === 'read'
                      ? 'is-read-pulse'
                      : 'is-write-pulse'
                    : '';
                const addr = formatHexAddress(queueMemory.baseAddr + idx * queueMemory.elemBytes);

                const tag = isFront && isRear ? 'F/R' : isFront ? 'FRONT' : isRear ? 'REAR' : isActive ? 'USED' : isStale ? 'LAZY' : 'FREE';
                return (
                  <button
                    key={`ws-qram-${idx}`}
                    type="button"
                    className={`ram-cell ${isFront ? 'is-top' : isActive ? 'is-active' : isStale ? 'is-stale' : ''} ${pulseCls} ${idx === safeSelIdx ? 'is-selected' : ''}`}
                    style={{ cursor: 'pointer', flexShrink: 0 }}
                    onClick={() => setSelectedIdx(idx)}
                  >
                    <span className="ram-addr">{addr}</span>
                    <strong className="ram-val">{val === null ? '∅' : String(val)}</strong>
                    <span className="ram-meta">[{idx}] {tag}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="ll-chain" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
              <span className="badge badge--mono badge--predict" style={{ flexShrink: 0 }}>front</span>
              <span style={{ color: 'var(--ink-muted)', flexShrink: 0 }}>→</span>
              {queueMemory.heapNodes.length === 0 ? (
                <span className="badge badge--mono">None (Empty)</span>
              ) : (
                queueMemory.heapNodes.map((node, idx) => (
                  <div key={node.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <div className={`ll-node ${idx === 0 ? 'is-head' : ''}`}>
                      <span className="ram-addr">{node.addr}</span>
                      <strong className="font-mono" style={{ fontSize: '0.9rem' }}>
                        {String(node.val)} | next*
                      </strong>
                      <span className="ram-meta">
                        {idx === queueMemory.heapNodes.length - 1
                          ? 'REAR'
                          : idx === 0
                          ? 'FRONT'
                          : `→ ${queueMemory.heapNodes[idx + 1]?.addr}`}
                      </span>
                    </div>
                    <span style={{ color: 'var(--ink-muted)' }}>→</span>
                  </div>
                ))
              )}
              {queueMemory.heapNodes.length > 0 && (
                <span className="badge badge--mono" style={{ flexShrink: 0 }}>None</span>
              )}
            </div>
          )}
        </div>

        <div className="ws-mem-footer">
          {!isLinked && (
            <code className="ws-mem-formula" dir="ltr">
              (front + i) % cap → [{safeSelIdx}] = {formatHexAddress(queueMemory.baseAddr)} + ({safeSelIdx} × {queueMemory.elemBytes}) = {formatHexAddress(selAddr)}
            </code>
          )}
          <div className="ws-mem-diff">
            {isAr ? queueMemory.lastDiffAr : queueMemory.lastDiffEn}
          </div>
        </div>
      </div>
    );
  }

  if (placedType === 'compare-ds' && stackMemory && queueMemory) {
    const topIdx = stackValues.length - 1;
    const rearIdx =
      queueMemory.count > 0
        ? (queueMemory.frontIdx + queueMemory.count - 1) % queueMemory.capacity
        : -1;
    return (
      <div className="ws-mem-panel" data-simo-target="ram-strip">
        <div className="ws-mem-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <Database size={14} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.84rem' }}>
              {isAr ? 'مقارنة الذاكرة: Stack RAM مقابل Queue Circular RAM' : 'Memory Snapshot: Stack vs Circular Queue'}
            </strong>
          </div>
        </div>
        <div className="ws-compare-cols">
          <div className="ws-mem-summary-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.8rem' }}>Stack (LIFO)</strong>
              <span className="badge badge--mono badge--predict">top = {topIdx}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="badge badge--mono">cap = {stackMemory.backing === 'fixed' ? stackMemory.fixedCapacity : stackMemory.capacity}</span>
              <span className="badge badge--mono badge--peek">Reads: {stackMemory.reads}</span>
              <span className="badge badge--mono badge--pop">Writes: {stackMemory.writes}</span>
            </div>
          </div>
          <div className="ws-mem-summary-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.8rem' }}>Queue (FIFO)</strong>
              <span className="badge badge--mono badge--push">front={queueMemory.frontIdx} · rear={rearIdx}</span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className="badge badge--mono">cap = {queueMemory.capacity}</span>
              <span className="badge badge--mono badge--peek">Reads: {queueMemory.reads}</span>
              <span className="badge badge--mono badge--pop">Writes: {queueMemory.writes}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (
    placedType === 'array' ||
    placedType === 'linear-search' ||
    placedType === 'binary-search' ||
    placedType === 'compare-search'
  ) {
    const isLinear = placedType === 'linear-search';
    const isCompareSearch = placedType === 'compare-search';
    const arr = arrayEvent?.array || arrayValues || [];
    const safeSelIdx = Math.max(0, Math.min(Math.max(0, arr.length - 1), selectedIdx));
    const selAddr = arrayBaseAddr + safeSelIdx * arrayStride;
    const totalBytes = arr.length * arrayStride;
    const byteLabel =
      totalBytes >= 1024
        ? `${(totalBytes / 1024).toFixed(1)} KB (${arr.length.toLocaleString()} × ${arrayStride}B)`
        : `${totalBytes}B (${arr.length} × ${arrayStride}B)`;

    const renderRamCell = (val, idx) => {
      const linIdx = isCompareSearch
        ? compareArrayInfo?.linearIdx
        : isLinear
        ? arrayEvent?.index
        : undefined;
      const binMid = isCompareSearch ? compareArrayInfo?.binaryMid : arrayEvent?.mid;
      const binLow = isCompareSearch ? compareArrayInfo?.binaryLow : arrayEvent?.low;
      const binHigh = isCompareSearch ? compareArrayInfo?.binaryHigh : arrayEvent?.high;
      const isLinHit = isCompareSearch && compareArrayInfo?.linearFound === idx;
      const isBinHit = isCompareSearch && compareArrayInfo?.binaryFound === idx;
      const isMid = binMid === idx;
      const isLinCur = linIdx === idx;
      const isFound = isCompareSearch
        ? isLinHit || isBinHit
        : arrayEvent?.foundIndex === idx;
      const isCompare = arrayEvent?.compareIndices?.includes(idx);
      const isSwap = arrayEvent?.swapIndices?.includes(idx);
      const isDim = isCompareSearch
        ? typeof binLow === 'number' &&
          typeof binHigh === 'number' &&
          (idx < binLow || idx > binHigh) &&
          !isLinCur
        : isLinear
        ? typeof linIdx === 'number' && idx < linIdx && !isFound
        : typeof binLow === 'number' &&
          typeof binHigh === 'number' &&
          (idx < binLow || idx > binHigh);
      const addr = formatHexAddress(arrayBaseAddr + idx * arrayStride);
      const tag = isCompareSearch
        ? isLinCur && isMid
          ? 'LIN/MID'
          : isFound
          ? 'HIT'
          : isMid
          ? 'MID'
          : isLinCur
          ? 'LIN'
          : `[${idx}]`
        : isFound
        ? 'FOUND'
        : isSwap
        ? 'SWAP'
        : isMid
        ? 'MID'
        : isLinCur
        ? 'i'
        : isCompare
        ? 'CMP'
        : idx === binLow
        ? 'LOW'
        : idx === binHigh
        ? 'HIGH'
        : `[${idx}]`;

      return (
        <button
          key={`ws-aram-${idx}`}
          type="button"
          className={`ram-cell ${isFound || isMid ? 'is-top' : isSwap ? 'is-stale' : isLinCur || isCompare ? 'is-active' : ''} ${idx === safeSelIdx ? 'is-selected' : ''} ${isSwap ? 'is-write-pulse' : isMid || isLinCur || isCompare ? 'is-read-pulse' : ''}`}
          style={{ cursor: 'pointer', flexShrink: 0, opacity: isDim ? 0.42 : 1 }}
          onClick={() => setSelectedIdx(idx)}
        >
          <span className="ram-addr">{addr}</span>
          <strong className="ram-val">{val}</strong>
          <span className="ram-meta">{tag}</span>
        </button>
      );
    };

    const ramFocusIdx = isCompareSearch
      ? compareArrayInfo?.binaryFound >= 0
        ? compareArrayInfo.binaryFound
        : compareArrayInfo?.binaryMid >= 0
        ? compareArrayInfo.binaryMid
        : compareArrayInfo?.linearIdx >= 0 && compareArrayInfo.linearIdx < arr.length
        ? compareArrayInfo.linearIdx
        : safeSelIdx
      : arrayEvent?.foundIndex >= 0
      ? arrayEvent.foundIndex
      : typeof arrayEvent?.mid === 'number' && arrayEvent.mid >= 0
      ? arrayEvent.mid
      : typeof arrayEvent?.index === 'number' && arrayEvent.index < arr.length
      ? arrayEvent.index
      : safeSelIdx;

    return (
      <div className="ws-mem-panel" data-simo-target="ram-strip">
        <div className="ws-mem-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <Database size={14} style={{ color: 'var(--brand-primary)' }} />
            <strong style={{ fontSize: '0.84rem' }}>
              {isCompareSearch
                ? isAr
                  ? 'خريطة الذاكرة المشتركة (LIN + MID)'
                  : 'Shared Array RAM Layout (LIN + MID)'
                : isAr
                ? 'خريطة المصفوفة المتصلة في RAM'
                : 'Contiguous Array RAM Layout'}
            </strong>
            <span className="badge badge--mono">{byteLabel}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span className="ws-mem-label" dir="ltr">BASE:</span>
              {ARRAY_BASES.map((base) => (
                <button
                  key={base}
                  type="button"
                  className={`chip-btn font-mono ${arrayBaseAddr === base ? 'is-active' : ''}`}
                  style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                  onClick={() => onChangeArrayBase?.(base)}
                >
                  {formatHexAddress(base)}
                </button>
              ))}
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span className="ws-mem-label">{isAr ? 'الحجم:' : 'Stride:'}</span>
              {[4, 8].map((bytes) => (
                <button
                  key={bytes}
                  type="button"
                  className={`chip-btn font-mono ${arrayStride === bytes ? 'is-active' : ''}`}
                  style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                  onClick={() => onChangeArrayStride?.(bytes)}
                >
                  {bytes}B
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="ws-mem-scroll" dir="ltr">
          {arr.length === 0 ? (
            <div style={{ padding: '10px 4px', fontSize: '0.78rem', color: 'var(--ink-muted)', textAlign: 'center' }}>
              {isAr ? 'أدخل أرقاماً صالحة لعرض خلايا الذاكرة.' : 'Enter valid numbers to inspect RAM cells.'}
            </div>
          ) : arr.length > 24 ? (
            <VirtualizedCellStrip
              count={arr.length}
              itemWidth={92}
              height={84}
              focusIndex={ramFocusIdx}
              lang={lang}
              renderItem={(idx) => renderRamCell(arr[idx], idx)}
            />
          ) : (
            <div className="ram-strip" style={{ justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
              {arr.map((val, idx) => renderRamCell(val, idx))}
            </div>
          )}
        </div>

        <div className="ws-mem-footer">
          {arr.length > 0 && (
            <code className="ws-mem-formula" dir="ltr">
              arr[{safeSelIdx}] @ {formatHexAddress(arrayBaseAddr)} + ({safeSelIdx} × {arrayStride}) = {formatHexAddress(selAddr)}
            </code>
          )}
          <div className="ws-mem-diff">
            {isCompareSearch
              ? isAr
                ? 'تقارن خريطة RAM بين مؤشر البحث الخطي (LIN) ومنتصف البحث الثنائي (MID) على نفس الخلايا.'
                : 'RAM view highlights both Linear index (LIN) and Binary midpoint (MID) across contiguous addresses.'
              : arrayEvent
              ? isAr
                ? arrayEvent.explanationAr
                : arrayEvent.explanationEn
              : isAr
              ? 'العناصر مخزّنة متجاورة في الذاكرة — اضغط على أي خانة لعرض عنوانها الفيزيائي.'
              : 'Elements sit contiguously in RAM — click any cell to inspect its physical address.'}
          </div>
        </div>
      </div>
    );
  }

  // CPU Scheduler: Live PCB (Process Control Block) Memory Table
  const basePcbAddr = 0x8000;
  const activeId = cpuEvent?.activeProcess?.id || null;
  const readyIds = new Set((cpuEvent?.readyQueue || []).map((p) => p.id));
  const waitingMap = cpuEvent?.waitingMap || {};
  const ganttTotal = {};
  (cpuEvent?.gantt || []).forEach((g) => {
    ganttTotal[g.id] = (ganttTotal[g.id] || 0) + (g.end - g.start);
  });

  return (
    <div className="ws-mem-panel" data-simo-target="ram-strip">
      <div className="ws-mem-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          <Cpu size={14} style={{ color: 'var(--brand-primary)' }} />
          <strong style={{ fontSize: '0.84rem' }}>
            {isAr ? 'ذاكرة النظام: جدول كتل العمليات (PCB Table)' : 'OS RAM: Process Control Blocks (PCB)'}
          </strong>
          <span className="badge badge--mono">BASE = 0x8000</span>
        </div>
        <span className="badge badge--mono badge--predict">
          t = {cpuEvent?.currentTime ?? 0}
        </span>
      </div>

      <div className="ws-pcb-grid" dir="ltr">
        {cpuProcesses.map((proc, idx) => {
          const addr = formatHexAddress(basePcbAddr + idx * 0x40);
          const used = ganttTotal[proc.id] || 0;
          const remaining = Math.max(0, proc.burst - used);
          const state =
            activeId === proc.id
              ? 'RUNNING'
              : remaining === 0 && used > 0
              ? 'DONE'
              : readyIds.has(proc.id) || !cpuEvent
              ? 'READY'
              : 'WAITING';
          const waitTime = waitingMap[proc.id];

          return (
            <div
              key={proc.id}
              className={`ws-pcb-card ${
                state === 'RUNNING' ? 'is-running' : state === 'DONE' ? 'is-done' : ''
              }`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <strong className="font-mono" style={{ fontSize: '0.86rem' }}>{proc.id}</strong>
                <span className="ram-addr">{addr}</span>
              </div>
              <div className="ws-pcb-meta">
                <span>state: <b>{state}</b></span>
                <span>rem: <b>{remaining}/{proc.burst}</b></span>
                <span>wait: <b>{waitTime ?? '—'}</b></span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="ws-mem-footer">
        <div className="ws-mem-diff">
          {cpuEvent
            ? isAr
              ? `تحديث سياق PCB عند t = ${cpuEvent.currentTime}: العملية النشطة ${activeId || '—'}.`
              : `PCB context updated at t = ${cpuEvent.currentTime}: active process ${activeId || '—'}.`
            : isAr
            ? 'كل عملية تملك PCB بمساحة 64B (0x40) في ذاكرة نواة النظام.'
            : 'Each process occupies a 64B (0x40) PCB slot in kernel RAM.'}
        </div>
      </div>
    </div>
  );
}
