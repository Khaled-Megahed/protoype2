import { useEffect, useRef } from 'react';
import { registerVizController } from '../engine/simoVizBus';

/**
 * Registers the active visualizer's live manipulation handler with Simo's bus.
 * Uses a ref so action handlers always read the freshest React state without
 * tearing down or re-registering on every render.
 */
export function useSimoVizController(kind, actions, handler, enabled = true) {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  });

  const actionsKey = Array.isArray(actions) ? actions.join(',') : '';

  useEffect(() => {
    if (!enabled || !kind) return undefined;
    const actionList = actionsKey ? actionsKey.split(',') : [];
    return registerVizController({
      kind,
      actions: actionList,
      execute: (action) => handlerRef.current?.(action),
    });
  }, [enabled, kind, actionsKey]);
}
