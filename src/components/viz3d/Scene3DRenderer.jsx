import { CpuScene3D } from './scenes/CpuScene3D';
import { QueueScene3D } from './scenes/QueueScene3D';
import { SearchScene3D } from './scenes/SearchScene3D';
import { StackScene3D } from './scenes/StackScene3D';

/**
 * Unified reusable dispatcher for SIMULAR's procedural 3D Isometric Studio Engine.
 * Designed so Free Space adopts it first, and future curriculum topics can reuse the
 * exact same scenes with consistent props, theme variables, and reduced-motion behavior.
 */
export function Scene3DRenderer({
  componentType = 'stack',
  currentStepData = null,
  currentStep = 0,
  totalSteps = 0,
  lang = 'ar',
  fallbackState = null,
  animSpeed = 1,
  compact = false,
  onSelectTarget = null,
  onGoToStep = null,
  stackItems = null,
  queueItems = null,
  opSeq = 0,
  lastAction = null,
}) {
  if (componentType === 'stack') {
    const stack = currentStepData?.stack || fallbackState?.stack || [];
    return (
      <StackScene3D
        stack={stack}
        stackItems={stackItems}
        currentEvent={currentStepData}
        opSeq={opSeq}
        lastAction={lastAction}
        currentStep={currentStep}
        totalSteps={totalSteps}
        lang={lang}
        animSpeed={animSpeed}
        compact={compact}
      />
    );
  }

  if (componentType === 'queue') {
    const queue = currentStepData?.queue || fallbackState?.queue || [];
    return (
      <QueueScene3D
        queue={queue}
        queueItems={queueItems}
        currentEvent={currentStepData}
        opSeq={opSeq}
        lastAction={lastAction}
        currentStep={currentStep}
        totalSteps={totalSteps}
        lang={lang}
        animSpeed={animSpeed}
        compact={compact}
      />
    );
  }

  if (componentType === 'linear-search' || componentType === 'binary-search') {
    return (
      <SearchScene3D
        mode={componentType}
        currentStepData={currentStepData}
        currentStep={currentStep}
        totalSteps={totalSteps}
        fallbackState={fallbackState}
        lang={lang}
        animSpeed={animSpeed}
        compact={compact}
        onSelectTarget={onSelectTarget}
      />
    );
  }

  return (
    <CpuScene3D
      currentStepData={currentStepData}
      currentStep={currentStep}
      totalSteps={totalSteps}
      fallbackState={fallbackState}
      lang={lang}
      animSpeed={animSpeed}
      compact={compact}
      onGoToStep={onGoToStep}
    />
  );
}
