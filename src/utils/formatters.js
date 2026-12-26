/**
 * Shared formatting helpers for Python runtime values and memory addresses.
 */

export function formatPythonValue(val) {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'string') return `"${val}"`;
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (Array.isArray(val) || typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function formatHexAddress(addr) {
  return `0x${addr.toString(16).toUpperCase()}`;
}
