import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dices,
  Eye,
  FastForward,
  FolderOpen,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Shuffle,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { SpeedControl } from '../ui/SpeedControl';

/**
 * Unified, context-aware primary control dock for Free Space.
 * Consolidates ALL essential inputs, data-structure operations, algorithm
 * execution controls, retained inline tools, speed control, and contextual
 * status into ONE consistent bottom dock across all 8 workspace modes:
 * - stack / queue / compare-ds
 * - linear-search / binary-search / compare-search
 * - cpu / compare-cpu
 */
export function WorkspaceControlDock({
  placedType = 'stack',
  lang = 'ar',
  speed = 1,
  onChangeSpeed,
  statusSlot = null,
  // Stack props
  stackInput = '',
  onStackInputChange,
  onStackPush,
  onStackPop,
  onStackPeek,
  onStackIsEmpty,
  onStackRandom,
  onStackPushBatch,
  onStackClear,
  stackCount = 0,
  stackCanUndo = false,
  stackCanRedo = false,
  onStackUndo,
  onStackRedo,
  // Queue props
  queueInput = '',
  onQueueInputChange,
  onQueueEnqueue,
  onQueueDequeue,
  onQueueFront,
  onQueueRear,
  onQueueIsEmpty,
  onQueueRandom,
  onQueueEnqueueBatch,
  onQueueClear,
  queueCount = 0,
  queueCanUndo = false,
  queueCanRedo = false,
  onQueueUndo,
  onQueueRedo,
  // Compare DS props
  compareDsInput = '',
  onCompareDsInputChange,
  compareDsScope = 'both',
  onCompareDsScopeChange,
  onCompareInsertBoth,
  onCompareRemoveBoth,
  onCompareInspectBoth,
  onCompareRandom4,
  onCompareClearBoth,
  // Search props
  elementsInput = '',
  onElementsInputChange,
  largeArrayCount = null,
  onResetLargeArray,
  parsedOk = true,
  searchError = null,
  searchTarget = '',
  onSearchTargetChange,
  isParsedSorted = true,
  onSortArray,
  onShuffleArray,
  randomLen = 10,
  maxRandomLen = 10000,
  onRandomLenChange,
  onRandomArray,
  onClearArray,
  arrayCanUndo = false,
  arrayCanRedo = false,
  onArrayUndo,
  onArrayRedo,
  // CPU props
  cpuAlgo = 'rr',
  onCpuAlgoChange,
  cpuQuantum = 2,
  onCpuQuantumChange,
  cpuProcesses = [],
  onCpuBurstChange,
  onCpuAddProcess,
  onCpuRemoveProcess,
  onCpuRandomProcesses,
  onCpuResetProcesses,
  onCpuClearProcesses,
  // Saved Experiments props
  savedList = [],
  expName = '',
  onExpNameChange,
  onSaveExperiment,
  onLoadExperiment,
  onDeleteExperiment,
  // Timeline props (search / cpu / compare-search / compare-cpu)
  usesTimeline = false,
  currentStep = 0,
  totalSteps = 0,
  isPlaying = false,
  onTogglePlay,
  onNext,
  onPrev,
  onResetTimeline,
  onJumpToEnd,
  onGoToStep,
}) {
  const isAr = lang === 'ar';
  const [selectedSavedId, setSelectedSavedId] = useState('');
  const [batchCount, setBatchCount] = useState('10');
  const isSearchMode =
    placedType === 'linear-search' ||
    placedType === 'binary-search' ||
    placedType === 'compare-search';
  const isCpuMode = placedType === 'cpu' || placedType === 'compare-cpu';
  const timelineDisabled = totalSteps === 0;
  const progressPercent =
    totalSteps > 0 ? Math.round((currentStep / totalSteps) * 100) : 0;
  const activeSaved = savedList.find((item) => item.id === selectedSavedId) || savedList[0] || null;
  const sortRecommended =
    (placedType === 'binary-search' || placedType === 'compare-search') &&
    parsedOk &&
    !isParsedSorted;
  const showExecGroup = placedType === 'stack' || placedType === 'queue' || usesTimeline;
  const showSpeedControl = Boolean(usesTimeline);
  const showPlaybackGroup = showSpeedControl || Boolean(statusSlot);

  const triggerBatchAdd = (callback) => {
    const n = Math.max(1, Math.min(1000, Math.round(Number(batchCount) || 1)));
    setBatchCount(String(n));
    callback?.(n);
  };

  useEffect(() => {
    if (!usesTimeline || timelineDisabled) return undefined;
    const handleGlobalKeyDown = (e) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      if (
        target?.closest?.(
          'input, textarea, select, [contenteditable="true"], .simo-chat-window, [role="dialog"], [role="listbox"]'
        )
      ) {
        return;
      }
      e.preventDefault();
      onTogglePlay?.();
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [usesTimeline, timelineDisabled, onTogglePlay]);

  const handleDockKeyDown = (e) => {
    if (!usesTimeline || timelineDisabled) return;
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (isAr) onPrev?.();
      else onNext?.();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (isAr) onNext?.();
      else onPrev?.();
    }
  };

  return (
    <div
      className="ws-control-dock ws-essential-bar"
      data-mode={placedType}
      data-simo-target="ws-controls"
      role="region"
      aria-label={isAr ? 'لوحة التحكم الموحدة' : 'Unified controls'}
      onKeyDown={handleDockKeyDown}
    >
      <div className="ws-dock-main">
        {/* Group 1: Input & Mode-Specific Operations */}
        <div className="ws-dock-group ws-dock-group--input">
          {placedType === 'stack' && (
            <>
              <input
                type="text"
                className="input-field input-field--mono ws-essential-input"
                value={stackInput}
                onChange={(e) => onStackInputChange?.(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onStackPush?.();
                }}
                aria-label={isAr ? 'قيمة للإضافة' : 'Value to push'}
                placeholder="35"
              />
              <button
                type="button"
                className="btn btn--sm btn--push"
                onClick={() => onStackPush?.()}
              >
                <ArrowDown size={14} />
                <bdi dir="ltr" className="font-mono">push</bdi>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--pop"
                onClick={onStackPop}
              >
                <ArrowUp size={13} />
                <bdi dir="ltr" className="font-mono">pop</bdi>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--peek"
                onClick={onStackPeek}
              >
                <Eye size={13} />
                <bdi dir="ltr" className="font-mono">peek</bdi>
              </button>
            </>
          )}

          {placedType === 'queue' && (
            <>
              <input
                type="text"
                className="input-field input-field--mono ws-essential-input"
                value={queueInput}
                onChange={(e) => onQueueInputChange?.(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onQueueEnqueue?.();
                }}
                aria-label={isAr ? 'قيمة للإضافة' : 'Value to enqueue'}
                placeholder="36"
              />
              <button
                type="button"
                className="btn btn--sm btn--push"
                onClick={() => onQueueEnqueue?.()}
              >
                <Plus size={14} />
                <bdi dir="ltr" className="font-mono">enqueue</bdi>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--pop"
                onClick={onQueueDequeue}
              >
                <bdi dir="ltr" className="font-mono">dequeue</bdi>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--peek"
                onClick={onQueueFront}
              >
                <bdi dir="ltr" className="font-mono">front</bdi>
              </button>
            </>
          )}

          {placedType === 'compare-ds' && (
            <>
              <div
                className="segmented-control ws-dock-seg ws-compare-scope"
                role="group"
                aria-label={isAr ? 'نطاق العملية' : 'Operation target'}
              >
                {[
                  { id: 'both', label: isAr ? 'الكل' : 'Both' },
                  { id: 'stack', label: 'Stack' },
                  { id: 'queue', label: 'Queue' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`segmented-btn ${compareDsScope === opt.id ? 'is-active' : ''}`}
                    aria-pressed={compareDsScope === opt.id}
                    onClick={() => onCompareDsScopeChange?.(opt.id)}
                  >
                    <span dir={opt.id === 'both' ? undefined : 'ltr'}>{opt.label}</span>
                  </button>
                ))}
              </div>
              <input
                type="text"
                className="input-field input-field--mono ws-essential-input"
                value={compareDsInput}
                onChange={(e) => onCompareDsInputChange?.(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onCompareInsertBoth?.();
                }}
                aria-label={isAr ? 'قيمة للإضافة' : 'Value to insert'}
                placeholder="15"
              />
              <button
                type="button"
                className="btn btn--sm btn--push"
                onClick={() => onCompareInsertBoth?.()}
              >
                <Plus size={14} />
                <span>{isAr ? 'إضافة' : 'Insert'}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--pop"
                onClick={onCompareRemoveBoth}
              >
                <span>{isAr ? 'إخراج' : 'Remove'}</span>
              </button>
              <button
                type="button"
                className="btn btn--sm btn--peek"
                onClick={onCompareInspectBoth}
              >
                <Eye size={13} />
                <span>{isAr ? 'معاينة' : 'Inspect'}</span>
              </button>
            </>
          )}

          {isSearchMode && (
            <>
              <div className="ws-dock-field">
                <label
                  htmlFor="ws-dock-array-input"
                  className="ws-inline-target-label"
                  dir="ltr"
                >
                  Array
                </label>
                {largeArrayCount ? (
                  <div className="ws-dock-large-badge" dir="ltr">
                    <span className="badge badge--mono badge--brand">
                      n = {largeArrayCount.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      className="btn btn--xs"
                      onClick={onResetLargeArray}
                    >
                      {isAr ? 'يدوي' : 'Manual'}
                    </button>
                  </div>
                ) : (
                  <input
                    id="ws-dock-array-input"
                    type="text"
                    className={`input-field input-field--mono ws-dock-array-input ${
                      !parsedOk ? 'is-invalid' : ''
                    }`}
                    dir="ltr"
                    value={elementsInput}
                    onChange={(e) => onElementsInputChange?.(e.target.value)}
                    aria-label={isAr ? 'عناصر المصفوفة' : 'Array values'}
                  />
                )}
                {!parsedOk && (
                  <span
                    className="ws-dock-error"
                    role="alert"
                    title={searchError || ''}
                  >
                    <AlertTriangle size={13} />
                    <span>{searchError}</span>
                  </span>
                )}
              </div>

              <div className="ws-inline-target">
                <label
                  htmlFor="ws-inline-target-input"
                  className="ws-inline-target-label"
                  dir="ltr"
                >
                  Target
                </label>
                <input
                  id="ws-inline-target-input"
                  type="text"
                  className="input-field input-field--mono ws-dock-target-input"
                  dir="ltr"
                  value={searchTarget}
                  onChange={(e) => onSearchTargetChange?.(e.target.value)}
                />
              </div>
            </>
          )}

          {isCpuMode && (
            <>
              {placedType === 'cpu' && (
                <div className="segmented-control ws-dock-seg" dir="ltr">
                  <button
                    type="button"
                    className={`segmented-btn ${cpuAlgo === 'fcfs' ? 'is-active' : ''}`}
                    onClick={() => onCpuAlgoChange?.('fcfs')}
                  >
                    FCFS
                  </button>
                  <button
                    type="button"
                    className={`segmented-btn ${cpuAlgo === 'rr' ? 'is-active' : ''}`}
                    onClick={() => onCpuAlgoChange?.('rr')}
                  >
                    Round Robin
                  </button>
                </div>
              )}
              {(cpuAlgo === 'rr' || placedType === 'compare-cpu') && (
                <div className="ws-inline-target">
                  <label
                    htmlFor="ws-dock-quantum-input"
                    className="ws-inline-target-label"
                    dir="ltr"
                  >
                    q =
                  </label>
                  <input
                    id="ws-dock-quantum-input"
                    type="number"
                    min={1}
                    max={25}
                    className="input-field input-field--mono ws-dock-quantum-input"
                    dir="ltr"
                    value={cpuQuantum}
                    aria-label="Quantum"
                    onChange={(e) =>
                      onCpuQuantumChange?.(
                        Math.max(1, Math.min(25, Number(e.target.value) || 2))
                      )
                    }
                  />
                </div>
              )}
            </>
          )}
        </div>

        {showExecGroup && (
          <>
            <span className="ws-dock-divider" aria-hidden="true" />

            {/* Group 2: Execution & Step Navigation */}
            <div className="ws-dock-group ws-dock-group--exec">
              {placedType === 'stack' && (
                <>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--subtle"
                    disabled={!stackCanUndo}
                    onClick={onStackUndo}
                    aria-label={isAr ? 'تراجع' : 'Undo'}
                    title={isAr ? 'تراجع (Undo)' : 'Undo'}
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--subtle"
                    disabled={!stackCanRedo}
                    onClick={onStackRedo}
                    aria-label={isAr ? 'إعادة' : 'Redo'}
                    title={isAr ? 'إعادة (Redo)' : 'Redo'}
                  >
                    <Redo2 size={14} />
                  </button>
                </>
              )}

              {placedType === 'queue' && (
                <>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--subtle"
                    disabled={!queueCanUndo}
                    onClick={onQueueUndo}
                    aria-label={isAr ? 'تراجع' : 'Undo'}
                    title={isAr ? 'تراجع (Undo)' : 'Undo'}
                  >
                    <Undo2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--subtle"
                    disabled={!queueCanRedo}
                    onClick={onQueueRedo}
                    aria-label={isAr ? 'إعادة' : 'Redo'}
                    title={isAr ? 'إعادة (Redo)' : 'Redo'}
                  >
                    <Redo2 size={14} />
                  </button>
                </>
              )}

              {usesTimeline && (
                <>
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    onClick={onTogglePlay}
                    disabled={timelineDisabled}
                    title={isAr ? 'تشغيل / إيقاف (Space)' : 'Play / Pause (Space)'}
                  >
                    {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                    <span>
                      {isPlaying
                        ? isAr
                          ? 'إيقاف'
                          : 'Pause'
                        : isAr
                        ? 'تشغيل'
                        : 'Play'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={onPrev}
                    disabled={timelineDisabled || currentStep <= 0}
                    aria-label="Previous step"
                    title={isAr ? 'السابق' : 'Prev'}
                  >
                    {isAr ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
                    <span className="ws-dock-step-label">{isAr ? 'السابق' : 'Prev'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    onClick={onNext}
                    disabled={timelineDisabled || currentStep >= totalSteps}
                    aria-label="Next step"
                    title={isAr ? 'التالي' : 'Next'}
                  >
                    <span className="ws-dock-step-label">{isAr ? 'التالي' : 'Next'}</span>
                    {isAr ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--icon btn--subtle"
                    onClick={onResetTimeline}
                    disabled={timelineDisabled || currentStep === 0}
                    aria-label="Reset timeline"
                    title={isAr ? 'إعادة إلى البداية' : 'Reset'}
                  >
                    <RotateCcw size={13} />
                  </button>
                  {totalSteps > 24 && (
                    <button
                      type="button"
                      className="btn btn--sm ws-dock-end-btn"
                      onClick={onJumpToEnd}
                      title={isAr ? 'النهاية' : 'End'}
                    >
                      <FastForward size={13} />
                      <span className="ws-dock-step-label">{isAr ? 'النهاية' : 'End'}</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )}

        {showPlaybackGroup && (
          <>
            <span className="ws-dock-divider" aria-hidden="true" />

            {/* Group 3: Playback Speed & Contextual Status */}
            <div className="ws-dock-group ws-dock-group--playback">
              {showSpeedControl && (
                <SpeedControl speed={speed} onChange={onChangeSpeed} lang={lang} />
              )}
              {usesTimeline && (
                <span className="badge badge--mono badge--brand" dir="ltr">
                  {currentStep.toLocaleString()} / {totalSteps.toLocaleString()}
                </span>
              )}
              {statusSlot}
            </div>
          </>
        )}
      </div>

      {/* Slim Integrated Timeline Scrubber (algorithm modes only) */}
      {usesTimeline && (
        <div className="ws-dock-scrubber">
          <div
            className="scrubber-track"
            role="slider"
            aria-label="Execution timeline"
            aria-valuemin={0}
            aria-valuemax={totalSteps}
            aria-valuenow={currentStep}
            tabIndex={timelineDisabled ? -1 : 0}
            onClick={(e) => {
              if (timelineDisabled) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(
                0,
                Math.min(1, (e.clientX - rect.left) / rect.width)
              );
              onGoToStep?.(Math.round(ratio * totalSteps));
            }}
          >
            <div className="scrubber-fill" style={{ width: `${progressPercent}%` }} />
            {totalSteps > 0 &&
              totalSteps <= 32 &&
              Array.from({ length: totalSteps + 1 }, (_, stepIdx) => {
                const leftPct = (stepIdx / totalSteps) * 100;
                return (
                  <button
                    key={stepIdx}
                    type="button"
                    className={`scrubber-tick ${
                      stepIdx === currentStep ? 'is-current' : ''
                    } ${stepIdx < currentStep ? 'is-visited' : ''}`}
                    style={{ left: `${leftPct}%` }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onGoToStep?.(stepIdx);
                    }}
                    aria-label={`Go to step ${stepIdx}`}
                  />
                );
              })}
          </div>
        </div>
      )}

      {/* Slim Inline Tools Row (directly in Bottom Bar — no popup/drawer) */}
      <div className="ws-dock-tools-row">
        <div className="ws-dock-tools-group">
          {placedType === 'stack' && (
            <>
              <button type="button" className="btn btn--xs btn--check" onClick={onStackIsEmpty}>
                <CheckCircle2 size={12} />
                <bdi dir="ltr" className="font-mono">empty?</bdi>
              </button>
              <button
                type="button"
                className="btn btn--xs"
                onClick={onStackRandom}
                title={isAr ? 'إضافة قيمة عشوائية' : 'Push random value'}
              >
                <Dices size={12} />
                <span>{isAr ? 'عشوائي' : 'Random'}</span>
              </button>
              <div className="ws-dock-batch-add">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  className="input-field input-field--mono ws-dock-count-input"
                  dir="ltr"
                  value={batchCount}
                  onChange={(e) => setBatchCount(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') triggerBatchAdd(onStackPushBatch);
                  }}
                  aria-label={isAr ? 'عدد العناصر للإضافة' : 'Number of elements to add'}
                  placeholder="n"
                />
                <button
                  type="button"
                  className="btn btn--xs"
                  onClick={() => triggerBatchAdd(onStackPushBatch)}
                  title={isAr ? 'إضافة n من العناصر' : 'Add n elements'}
                >
                  <Plus size={12} />
                  <span>{isAr ? 'إضافة' : 'Add'}</span>
                </button>
              </div>
              <button
                type="button"
                className="btn btn--xs ws-btn-danger"
                disabled={stackCount === 0}
                onClick={onStackClear}
                title={isAr ? 'تفريغ العناصر' : 'Empty all elements'}
              >
                <Trash2 size={12} />
                <span>{isAr ? 'تفريغ' : 'Empty'}</span>
              </button>
            </>
          )}

          {placedType === 'queue' && (
            <>
              <button type="button" className="btn btn--xs btn--peek" onClick={onQueueRear}>
                <bdi dir="ltr" className="font-mono">rear()</bdi>
              </button>
              <button type="button" className="btn btn--xs btn--check" onClick={onQueueIsEmpty}>
                <bdi dir="ltr" className="font-mono">is_empty()</bdi>
              </button>
              <button
                type="button"
                className="btn btn--xs"
                onClick={onQueueRandom}
                title={isAr ? 'إضافة قيمة عشوائية' : 'Enqueue random value'}
              >
                <Dices size={12} />
                <span>{isAr ? 'عشوائي' : 'Random'}</span>
              </button>
              <div className="ws-dock-batch-add">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  className="input-field input-field--mono ws-dock-count-input"
                  dir="ltr"
                  value={batchCount}
                  onChange={(e) => setBatchCount(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') triggerBatchAdd(onQueueEnqueueBatch);
                  }}
                  aria-label={isAr ? 'عدد العناصر للإضافة' : 'Number of elements to add'}
                  placeholder="n"
                />
                <button
                  type="button"
                  className="btn btn--xs"
                  onClick={() => triggerBatchAdd(onQueueEnqueueBatch)}
                  title={isAr ? 'إضافة n من العناصر' : 'Add n elements'}
                >
                  <Plus size={12} />
                  <span>{isAr ? 'إضافة' : 'Add'}</span>
                </button>
              </div>
              <button
                type="button"
                className="btn btn--xs ws-btn-danger"
                disabled={queueCount === 0}
                onClick={onQueueClear}
                title={isAr ? 'تفريغ العناصر' : 'Empty all elements'}
              >
                <Trash2 size={12} />
                <span>{isAr ? 'تفريغ' : 'Empty'}</span>
              </button>
            </>
          )}

          {placedType === 'compare-ds' && (
            <>
              <button
                type="button"
                className="btn btn--xs"
                onClick={onCompareRandom4}
              >
                <Dices size={12} />
                <span>{isAr ? '4 قيم عشوائية' : 'Random 4'}</span>
              </button>
              <button
                type="button"
                className="btn btn--xs ws-btn-danger"
                disabled={
                  compareDsScope === 'stack'
                    ? stackCount === 0
                    : compareDsScope === 'queue'
                    ? queueCount === 0
                    : stackCount === 0 && queueCount === 0
                }
                onClick={onCompareClearBoth}
                title={isAr ? 'تفريغ العناصر' : 'Empty all elements'}
              >
                <Trash2 size={12} />
                <span>{isAr ? 'تفريغ' : 'Empty'}</span>
              </button>
            </>
          )}

          {isSearchMode && (
            <>
              <button
                type="button"
                className={`btn btn--xs ${sortRecommended ? 'btn--peek' : ''}`}
                onClick={onSortArray}
              >
                <ArrowUpDown size={12} />
                <span>{isAr ? 'ترتيب' : 'Sort'}</span>
              </button>
              <button
                type="button"
                className="btn btn--xs"
                onClick={onShuffleArray}
                title={isAr ? 'خلط' : 'Shuffle'}
              >
                <Shuffle size={12} />
                <span>{isAr ? 'خلط' : 'Mix'}</span>
              </button>
              <div className="ws-dock-batch-add">
                <input
                  type="number"
                  min={2}
                  max={maxRandomLen}
                  className="input-field input-field--mono ws-dock-count-input"
                  dir="ltr"
                  value={randomLen}
                  onChange={(e) => onRandomLenChange?.(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onRandomArray?.();
                  }}
                  aria-label={isAr ? 'عدد عناصر المصفوفة العشوائية' : 'Random array length'}
                  placeholder="n"
                />
                <button
                  type="button"
                  className="btn btn--xs"
                  onClick={onRandomArray}
                  title={isAr ? 'توليد عشوائي' : 'Generate random array'}
                >
                  <Dices size={12} />
                  <span>{isAr ? 'توليد' : 'Random'}</span>
                </button>
              </div>
              <button
                type="button"
                className="btn btn--xs btn--icon btn--subtle"
                disabled={!arrayCanUndo}
                onClick={onArrayUndo}
                aria-label={isAr ? 'تراجع' : 'Undo'}
                title={isAr ? 'تراجع (Undo)' : 'Undo'}
              >
                <Undo2 size={13} />
              </button>
              <button
                type="button"
                className="btn btn--xs btn--icon btn--subtle"
                disabled={!arrayCanRedo}
                onClick={onArrayRedo}
                aria-label={isAr ? 'إعادة' : 'Redo'}
                title={isAr ? 'إعادة (Redo)' : 'Redo'}
              >
                <Redo2 size={13} />
              </button>
              <button
                type="button"
                className="btn btn--xs ws-btn-danger"
                disabled={!largeArrayCount && !elementsInput.trim()}
                onClick={onClearArray}
                title={isAr ? 'تفريغ المصفوفة' : 'Empty array'}
              >
                <Trash2 size={12} />
                <span>{isAr ? 'تفريغ' : 'Empty'}</span>
              </button>
            </>
          )}

          {isCpuMode && (
            <>
              <div className="ws-dock-cpu-chips">
                {cpuProcesses.map((proc, idx) => (
                  <div key={proc.id} className="ws-dock-proc-chip">
                    <span className="ws-dock-proc-id" dir="ltr">
                      {proc.id}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      className="input-field input-field--mono ws-dock-proc-input"
                      dir="ltr"
                      aria-label={`${proc.id} Burst`}
                      value={proc.burst}
                      onChange={(e) => {
                        const val = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                        onCpuBurstChange?.(idx, val);
                      }}
                    />
                    {cpuProcesses.length > 2 && (
                      <button
                        type="button"
                        className="ws-dock-proc-del"
                        aria-label={isAr ? `حذف ${proc.id}` : `Remove ${proc.id}`}
                        title={isAr ? 'حذف' : 'Remove'}
                        onClick={() => onCpuRemoveProcess?.(idx)}
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {cpuProcesses.length < 15 && (
                <button
                  type="button"
                  className="btn btn--xs"
                  onClick={onCpuAddProcess}
                >
                  <Plus size={12} />
                  <span>{isAr ? 'إضافة' : 'Add'}</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn--xs btn--icon btn--subtle"
                onClick={onCpuRandomProcesses}
                title={isAr ? 'عشوائي' : 'Random'}
                aria-label={isAr ? 'عمليات عشوائية' : 'Random processes'}
              >
                <Dices size={12} />
              </button>
              <button
                type="button"
                className="btn btn--xs btn--icon btn--subtle"
                onClick={onCpuResetProcesses}
                title={isAr ? 'إعادة الضبط' : 'Reset'}
                aria-label={isAr ? 'إعادة ضبط العمليات' : 'Reset processes'}
              >
                <RotateCcw size={12} />
              </button>
              <button
                type="button"
                className="btn btn--xs ws-btn-danger"
                disabled={cpuProcesses.length === 0}
                onClick={onCpuClearProcesses}
                title={isAr ? 'تفريغ العمليات' : 'Empty processes'}
              >
                <Trash2 size={12} />
                <span>{isAr ? 'تفريغ' : 'Empty'}</span>
              </button>
            </>
          )}
        </div>

        <div className="ws-dock-saved">
          <input
            type="text"
            className="input-field ws-dock-saved-input"
            value={expName}
            onChange={(e) => onExpNameChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSaveExperiment?.();
            }}
            aria-label={isAr ? 'اسم التجربة' : 'Experiment name'}
            placeholder={isAr ? 'اسم التجربة...' : 'Experiment...'}
          />
          <button
            type="button"
            className="btn btn--xs"
            onClick={onSaveExperiment}
          >
            <Save size={12} />
            <span>{isAr ? 'حفظ' : 'Save'}</span>
          </button>
          {activeSaved && (
            <>
              <select
                className="input-field ws-dock-saved-select"
                aria-label={isAr ? 'التجارب المحفوظة' : 'Saved Experiments'}
                value={activeSaved.id}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedSavedId(id);
                  const found = savedList.find((item) => item.id === id);
                  if (found) onLoadExperiment?.(found);
                }}
              >
                {savedList.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn--xs btn--icon btn--subtle"
                aria-label={
                  isAr
                    ? `تحميل التجربة: ${activeSaved.name}`
                    : `Load experiment: ${activeSaved.name}`
                }
                title={isAr ? 'تحميل' : 'Load'}
                onClick={() => onLoadExperiment?.(activeSaved)}
              >
                <FolderOpen size={12} />
              </button>
              <button
                type="button"
                className="btn btn--xs btn--icon btn--subtle ws-btn-danger"
                aria-label={
                  isAr
                    ? `حذف التجربة: ${activeSaved.name}`
                    : `Delete experiment: ${activeSaved.name}`
                }
                title={isAr ? 'حذف' : 'Delete'}
                onClick={() => {
                  const nextFallback = savedList.find((item) => item.id !== activeSaved.id);
                  setSelectedSavedId(nextFallback ? nextFallback.id : '');
                  onDeleteExperiment?.(activeSaved.id);
                }}
              >
                <Trash2 size={12} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
