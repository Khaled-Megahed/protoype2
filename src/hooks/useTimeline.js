import { useCallback, useEffect, useMemo, useState } from 'react';

export const BASE_STEP_DELAY_MS = 850;
export const MIN_PLAYBACK_SPEED = 0.25;
export const MAX_PLAYBACK_SPEED = 500;
export const SPEED_PRESETS = [0.25, 0.5, 1, 2, 4, 8, 16, 50, 100, 500];
export const SPEED_STEPPER_STOPS = [0.25, 0.5, 1, 1.5, 2, 4, 8, 16, 50, 100, 500];

const EMPTY_STACK = [];
const EMPTY_QUEUE = [];

export function clampPlaybackSpeed(raw, maxSpeed = MAX_PLAYBACK_SPEED) {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 1;
  const clamped = Math.max(MIN_PLAYBACK_SPEED, Math.min(maxSpeed, num));
  return Math.round(clamped * 100) / 100;
}

export function formatPlaybackSpeed(speed) {
  const safe = clampPlaybackSpeed(speed);
  return `${Number(safe.toFixed(2))}×`;
}

export function speedToSliderPercent(speed, maxSpeed = MAX_PLAYBACK_SPEED) {
  const safe = clampPlaybackSpeed(speed, maxSpeed);
  const minLog = Math.log(MIN_PLAYBACK_SPEED);
  const maxLog = Math.log(Math.max(MIN_PLAYBACK_SPEED + 0.01, maxSpeed));
  return ((Math.log(safe) - minLog) / (maxLog - minLog)) * 100;
}

export function sliderPercentToSpeed(percent, maxSpeed = MAX_PLAYBACK_SPEED) {
  const clampedPct = Math.max(0, Math.min(100, Number(percent) || 0));
  const minLog = Math.log(MIN_PLAYBACK_SPEED);
  const maxLog = Math.log(Math.max(MIN_PLAYBACK_SPEED + 0.01, maxSpeed));
  const raw = Math.exp(minLog + (clampedPct / 100) * (maxLog - minLog));

  let snapped = raw;
  if (raw < 1) snapped = Math.round(raw / 0.05) * 0.05;
  else if (raw < 5) snapped = Math.round(raw / 0.25) * 0.25;
  else if (raw < 20) snapped = Math.round(raw);
  else if (raw < 100) snapped = Math.round(raw / 5) * 5;
  else snapped = Math.round(raw / 10) * 10;

  return clampPlaybackSpeed(snapped, maxSpeed);
}

export function getPlaybackTickConfig(speed) {
  const safeSpeed = clampPlaybackSpeed(speed);
  const rawDelay = BASE_STEP_DELAY_MS / safeSpeed;
  if (rawDelay >= 32) {
    const delayMs = Math.round(rawDelay);
    return {
      delayMs,
      stepStride: 1,
      stepsPerSec: Number((1000 / delayMs).toFixed(1)),
    };
  }
  const delayMs = 32;
  const stepStride = Math.max(1, Math.round((delayMs * safeSpeed) / BASE_STEP_DELAY_MS));
  return {
    delayMs,
    stepStride,
    stepsPerSec: Math.round((stepStride * 1000) / delayMs),
  };
}

export function useTimeline(events = []) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const setSpeedSafe = useCallback((nextSpeed) => {
    setSpeed((prev) => {
      const resolved = typeof nextSpeed === 'function' ? nextSpeed(prev) : nextSpeed;
      return clampPlaybackSpeed(resolved);
    });
  }, []);

  const isLazy = Boolean(
    events && !Array.isArray(events) && typeof events.getStep === 'function'
  );
  const totalSteps = Array.isArray(events)
    ? events.length
    : isLazy
    ? Math.max(0, Number(events.totalSteps) || 0)
    : 0;
  const effectivelyPlaying = isPlaying && totalSteps > 0 && currentStep < totalSteps;

  // Auto-advance when playing (with turbo multi-step batching above ~26x)
  useEffect(() => {
    if (!effectivelyPlaying) {
      return undefined;
    }

    const { delayMs, stepStride } = getPlaybackTickConfig(speed);
    const timer = setTimeout(() => {
      setCurrentStep((prev) => {
        const next = Math.min(prev + stepStride, totalSteps);
        if (next >= totalSteps) {
          setIsPlaying(false);
        }
        return next;
      });
    }, delayMs);

    return () => clearTimeout(timer);
  }, [effectivelyPlaying, currentStep, totalSteps, speed]);

  const startPlaybackFromBeginning = useCallback((nextTotal) => {
    setCurrentStep(0);
    setIsPlaying(nextTotal > 0);
  }, []);

  const play = useCallback(() => {
    if (totalSteps === 0) return;
    setCurrentStep((prev) => (prev >= totalSteps ? 0 : prev));
    setIsPlaying(true);
  }, [totalSteps]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  const nextStep = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.min(prev + 1, totalSteps));
  }, [totalSteps]);

  const prevStep = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }, []);

  const reset = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep(0);
  }, []);

  const jumpToEnd = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep(totalSteps);
  }, [totalSteps]);

  const goToStep = useCallback(
    (step) => {
      setIsPlaying(false);
      const clamped = Math.max(0, Math.min(Number(step) || 0, totalSteps));
      setCurrentStep(clamped);
    },
    [totalSteps]
  );

  const currentEvent = useMemo(
    () =>
      currentStep > 0 && currentStep <= totalSteps
        ? isLazy
          ? events.getStep(currentStep)
          : events[currentStep - 1]
        : null,
    [currentStep, totalSteps, isLazy, events]
  );

  const currentStack = currentEvent ? currentEvent.stack || EMPTY_STACK : EMPTY_STACK;
  const currentQueue = currentEvent ? currentEvent.queue || EMPTY_QUEUE : EMPTY_QUEUE;
  const activeLine =
    currentEvent && typeof currentEvent.sourceLine === 'number'
      ? currentEvent.sourceLine
      : null;

  return {
    currentStep,
    totalSteps,
    currentEvent,
    currentStack,
    currentQueue,
    activeLine,
    isPlaying: effectivelyPlaying,
    speed,
    setSpeed: setSpeedSafe,
    play,
    pause,
    togglePlay,
    nextStep,
    prevStep,
    reset,
    jumpToEnd,
    goToStep,
    startPlaybackFromBeginning,
  };
}
