import { useCallback, useEffect, useRef } from 'react';

/**
 * Manages keyed and anonymous timeouts with automatic cleanup on unmount.
 * Scheduling with an existing key cancels the previous timer for that key
 * so rapid interactions never leave overlapping state resets running.
 */
export function useTimeoutManager() {
  const keyedTimersRef = useRef(new Map());
  const anonTimersRef = useRef(new Set());

  const clearTimer = useCallback((key) => {
    const id = keyedTimersRef.current.get(key);
    if (id !== undefined) {
      clearTimeout(id);
      keyedTimersRef.current.delete(key);
    }
  }, []);

  const clearAll = useCallback(() => {
    keyedTimersRef.current.forEach((id) => clearTimeout(id));
    keyedTimersRef.current.clear();
    anonTimersRef.current.forEach((id) => clearTimeout(id));
    anonTimersRef.current.clear();
  }, []);

  const schedule = useCallback((callback, delayMs, key) => {
    if (key !== undefined) {
      const existing = keyedTimersRef.current.get(key);
      if (existing !== undefined) {
        clearTimeout(existing);
      }
      const id = setTimeout(() => {
        keyedTimersRef.current.delete(key);
        callback();
      }, delayMs);
      keyedTimersRef.current.set(key, id);
      return id;
    }

    const id = setTimeout(() => {
      anonTimersRef.current.delete(id);
      callback();
    }, delayMs);
    anonTimersRef.current.add(id);
    return id;
  }, []);

  useEffect(() => clearAll, [clearAll]);

  return { schedule, clearTimer, clearAll };
}
