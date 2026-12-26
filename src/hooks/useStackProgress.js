import { useCallback, useEffect, useState } from 'react';

const DEFAULT_STACK_PROGRESS_KEY = 'simular:stack-progress:v1';

function loadTrackProgress(storageKey) {
  if (typeof window === 'undefined') {
    return { completed: [], tried: [], finished: [], checkpoints: [] };
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return { completed: [], tried: [], finished: [], checkpoints: [] };
    const parsed = JSON.parse(raw);
    return {
      completed: Array.isArray(parsed?.completed) ? parsed.completed : [],
      tried: Array.isArray(parsed?.tried) ? parsed.tried : [],
      finished: Array.isArray(parsed?.finished) ? parsed.finished : [],
      checkpoints: Array.isArray(parsed?.checkpoints) ? parsed.checkpoints : [],
    };
  } catch {
    return { completed: [], tried: [], finished: [], checkpoints: [] };
  }
}

function saveTrackProgress(storageKey, completedSet, triedSet, finishedSet, checkpointsSet) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        completed: [...completedSet],
        tried: [...triedSet],
        finished: [...finishedSet],
        checkpoints: [...checkpointsSet],
      })
    );
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function addToSet(setter, id) {
  if (!id) return;
  setter((prev) => {
    if (prev.has(id)) return prev;
    const next = new Set(prev);
    next.add(id);
    return next;
  });
}

function mergeTrackSets(prevSet, incomingList) {
  if (!Array.isArray(incomingList) || incomingList.length === 0) return prevSet;
  let changed = false;
  for (const id of incomingList) {
    if (!prevSet.has(id)) {
      changed = true;
      break;
    }
  }
  if (!changed) return prevSet;
  const next = new Set(prevSet);
  for (const id of incomingList) next.add(id);
  return next;
}

/**
 * Encapsulates curriculum lesson completion, hands-on try state, explanation finish state,
 * and micro-checkpoint pass state with isolated localStorage persistence per track
 * plus non-destructive multi-tab union merging.
 */
export function useStackProgress(onStepVisited, storageKey = DEFAULT_STACK_PROGRESS_KEY) {
  const [completedSubLessons, setCompletedSubLessons] = useState(
    () => new Set(loadTrackProgress(storageKey).completed)
  );
  const [triedLessons, setTriedLessons] = useState(
    () => new Set(loadTrackProgress(storageKey).tried)
  );
  const [finishedExplanations, setFinishedExplanations] = useState(
    () => new Set(loadTrackProgress(storageKey).finished)
  );
  const [passedCheckpoints, setPassedCheckpoints] = useState(
    () => new Set(loadTrackProgress(storageKey).checkpoints)
  );

  useEffect(() => {
    saveTrackProgress(
      storageKey,
      completedSubLessons,
      triedLessons,
      finishedExplanations,
      passedCheckpoints
    );
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('simular_track_sync');
        ch.postMessage({
          storageKey,
          completed: [...completedSubLessons],
          tried: [...triedLessons],
          finished: [...finishedExplanations],
          checkpoints: [...passedCheckpoints],
        });
        ch.close();
      } catch {
        // Ignore restricted BroadcastChannel contexts
      }
    }
    if (storageKey === DEFAULT_STACK_PROGRESS_KEY) {
      onStepVisited?.(completedSubLessons.size);
    }
  }, [
    storageKey,
    completedSubLessons,
    triedLessons,
    finishedExplanations,
    passedCheckpoints,
    onStepVisited,
  ]);

  // Multi-tab union merge so concurrent tabs never silently overwrite each other
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const applyMerge = (data) => {
      if (!data || typeof data !== 'object') return;
      setCompletedSubLessons((prev) => mergeTrackSets(prev, data.completed));
      setTriedLessons((prev) => mergeTrackSets(prev, data.tried));
      setFinishedExplanations((prev) => mergeTrackSets(prev, data.finished));
      setPassedCheckpoints((prev) => mergeTrackSets(prev, data.checkpoints));
    };

    const onStorage = (ev) => {
      if (ev.key !== storageKey || !ev.newValue) return;
      try {
        applyMerge(JSON.parse(ev.newValue));
      } catch {
        // Ignore malformed cross-tab value
      }
    };
    window.addEventListener('storage', onStorage);

    let ch = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        ch = new BroadcastChannel('simular_track_sync');
        ch.onmessage = (ev) => {
          if (ev.data?.storageKey === storageKey) applyMerge(ev.data);
        };
      } catch {
        ch = null;
      }
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      ch?.close?.();
    };
  }, [storageKey]);

  const markCompleted = useCallback((subId) => {
    addToSet(setCompletedSubLessons, subId);
  }, []);

  const markTriedEntry = useCallback((subId) => {
    addToSet(setTriedLessons, subId);
  }, []);

  const markExplanationFinished = useCallback((subId) => {
    addToSet(setFinishedExplanations, subId);
  }, []);

  const markCheckpointPassed = useCallback(
    (subId) => {
      if (!subId) return;
      addToSet(setPassedCheckpoints, subId);
      if (triedLessons.has(subId)) {
        markCompleted(subId);
      }
    },
    [triedLessons, markCompleted]
  );

  const resetProgress = useCallback(() => {
    setCompletedSubLessons(new Set());
    setTriedLessons(new Set());
    setFinishedExplanations(new Set());
    setPassedCheckpoints(new Set());
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore storage errors
      }
    }
    if (storageKey === DEFAULT_STACK_PROGRESS_KEY) {
      onStepVisited?.(0);
    }
  }, [onStepVisited, storageKey]);

  return {
    completedSubLessons,
    triedLessons,
    finishedExplanations,
    passedCheckpoints,
    markCompleted,
    markTriedEntry,
    markExplanationFinished,
    markCheckpointPassed,
    resetProgress,
  };
}
