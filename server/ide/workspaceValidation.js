export const MAX_WORKSPACES_PER_USER = 15;
export const MAX_FILES_PER_WORKSPACE = 20;
export const MAX_FILE_BYTES = 64 * 1024;
export const MAX_WORKSPACE_BYTES = 256 * 1024;

const SAFE_PATH_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,95}$/;
const RESERVED_SEGMENTS = new Set(['.', '..', 'CON', 'PRN', 'AUX', 'NUL', '.env', '.git']);

export function validateWorkspacePath(rawPath) {
  if (typeof rawPath !== 'string') {
    return { ok: false, error: 'File path must be a string.' };
  }
  if (rawPath.includes('\0') || rawPath.includes('\\')) {
    return { ok: false, error: 'Invalid path characters.' };
  }
  const clean = rawPath.trim();
  if (!clean || clean.startsWith('/') || clean.startsWith('.') || clean.endsWith('/')) {
    return { ok: false, error: 'File path must be a relative path without leading dots or slashes.' };
  }
  if (clean.includes('..') || clean.includes('//')) {
    return { ok: false, error: 'Path traversal segments are forbidden.' };
  }
  if (!SAFE_PATH_RE.test(clean)) {
    return { ok: false, error: 'File path contains disallowed characters or exceeds 96 characters.' };
  }
  const segments = clean.split('/');
  for (const seg of segments) {
    if (!seg || seg.startsWith('.') || RESERVED_SEGMENTS.has(seg.toUpperCase()) || RESERVED_SEGMENTS.has(seg.toLowerCase())) {
      return { ok: false, error: `Reserved or hidden path segment "${seg}" is forbidden.` };
    }
  }
  return { ok: true, path: clean };
}

export function validateWorkspaceName(rawName) {
  const clean = String(rawName || '').trim();
  if (!clean || clean.length > 80) {
    return { ok: false, error: 'Workspace name must be between 1 and 80 characters.' };
  }
  return { ok: true, name: clean };
}

export function validateWorkspaceFiles(files) {
  if (!Array.isArray(files) || files.length === 0) {
    return { ok: false, error: 'Workspace must contain at least one file.' };
  }
  if (files.length > MAX_FILES_PER_WORKSPACE) {
    return { ok: false, error: `Maximum ${MAX_FILES_PER_WORKSPACE} files per workspace.` };
  }

  const seen = new Set();
  const normalized = [];
  let totalBytes = 0;

  for (const entry of files) {
    const pCheck = validateWorkspacePath(entry?.path);
    if (!pCheck.ok) return pCheck;
    if (seen.has(pCheck.path)) {
      return { ok: false, error: `Duplicate file path: ${pCheck.path}` };
    }
    seen.add(pCheck.path);

    if (typeof entry?.content !== 'string') {
      return { ok: false, error: `Content for ${pCheck.path} must be a string.` };
    }
    const sizeBytes = Buffer.byteLength(entry.content, 'utf8');
    if (sizeBytes > MAX_FILE_BYTES) {
      return { ok: false, error: `File ${pCheck.path} exceeds 64 KB limit.` };
    }
    totalBytes += sizeBytes;
    if (totalBytes > MAX_WORKSPACE_BYTES) {
      return { ok: false, error: 'Total workspace snapshot exceeds 256 KB limit.' };
    }

    normalized.push({
      path: pCheck.path,
      content: entry.content,
      sizeBytes,
    });
  }

  return { ok: true, files: normalized, totalBytes };
}
