import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Callback-driven step demo controller.
 * Runs all step updates inside event/interval callbacks (never synchronously inside
 * useEffect) to keep renders minimal and React Compiler happy.
 */
export function useDemoScript(totalSteps, onStep, intervalMs = 1450) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  const onStepRef = useRef(onStep);
  const timerRef = useRef(null);
  const stepRef = useRef(0);

  useEffect(() => {
    onStepRef.current = onStep;
  }, [onStep]);

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stepRef.current = 0;
    setIsPlaying(false);
    setCurrentStep(0);
  }, []);

  const start = useCallback(
    (onBeforeStart) => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      onBeforeStart?.();
      stepRef.current = 1;
      setIsPlaying(true);
      setCurrentStep(1);
      onStepRef.current?.(1);

      timerRef.current = setInterval(() => {
        const next = stepRef.current + 1;
        if (next > totalSteps) {
          stop();
          return;
        }
        stepRef.current = next;
        setCurrentStep(next);
        onStepRef.current?.(next);
      }, intervalMs);
    },
    [totalSteps, intervalMs, stop]
  );

  const toggle = useCallback(
    (onBeforeStart) => {
      if (isPlaying) stop();
      else start(onBeforeStart);
    },
    [isPlaying, stop, start]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  return { isPlaying, currentStep, totalSteps, start, stop, toggle };
}
