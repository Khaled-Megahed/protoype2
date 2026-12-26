/**
 * Module-level registry allowing Flying Simo (and chat-triggered demos)
 * to dispatch live visualization manipulations against whichever lab or
 * playground is currently mounted on screen.
 */

let activeController = null;

export function registerVizController({ kind, actions = [], execute }) {
  const token = {
    kind: String(kind || 'visualizer'),
    actions: Array.isArray(actions) ? [...new Set(actions)] : [],
    execute,
  };
  activeController = token;

  return () => {
    if (activeController === token) {
      activeController = null;
    }
  };
}

export function dispatchVizAction(action) {
  if (!activeController || typeof activeController.execute !== 'function') {
    return false;
  }
  if (!action || typeof action !== 'object' || !action.type) {
    return false;
  }
  if (
    activeController.actions.length > 0 &&
    !activeController.actions.includes(action.type)
  ) {
    return false;
  }

  activeController.execute({
    ...action,
    bySimo: action.bySimo ?? true,
  });
  return true;
}

export function getActiveVizCapabilities() {
  if (!activeController) return null;
  return {
    kind: activeController.kind,
    actions: [...activeController.actions],
  };
}
