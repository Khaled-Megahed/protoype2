import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  MAX_WORKSPACES_PER_USER,
  validateWorkspaceFiles,
  validateWorkspaceName,
  validateWorkspacePath,
} from './workspaceValidation.js';

export const DEFAULT_MAIN_PY = `# Welcome to SIMULAR Container IDE
name = input("Your name: ") if False else "Student"
print(f"Hello, {name}! Ready to code in Python 3.")
`;

function atomicWriteJson(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

/**
 * Persistent external workspace store independent of disposable container lifetimes.
 * - Uses Supabase PostgREST under per-user JWT (RLS enforced) when configured.
 * - Falls back to atomic disk-backed JSON store under `.simular-dev-data/workspaces/`
 *   in local dev so student files survive container deletion & server restarts.
 */
export class DiskWorkspaceStore {
  constructor({
    rootDir = process.env.VERCEL === '1'
      ? path.join(os.tmpdir(), 'simular-demo-workspaces')
      : path.resolve(process.cwd(), '.simular-dev-data/workspaces'),
    nowFn = Date.now,
  } = {}) {
    this.rootDir = rootDir;
    this.nowFn = nowFn;
  }

  _userDir(userId) {
    const safeUser = crypto.createHash('sha256').update(String(userId)).digest('hex').slice(0, 32);
    return path.join(this.rootDir, safeUser);
  }

  _wsFile(userId, workspaceId) {
    if (!/^[a-zA-Z0-9-]{8,64}$/.test(String(workspaceId || ''))) {
      return null;
    }
    return path.join(this._userDir(userId), `${workspaceId}.json`);
  }

  async listWorkspaces({ userId }) {
    const dir = this._userDir(userId);
    if (!fs.existsSync(dir)) return [];
    const entries = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    const out = [];
    for (const file of entries) {
      try {
        const ws = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
        if (ws.userId === userId) {
          out.push({
            id: ws.id,
            name: ws.name,
            entrypoint: ws.entrypoint,
            version: ws.version,
            fileCount: Array.isArray(ws.files) ? ws.files.length : 0,
            updatedAt: ws.updatedAt,
            createdAt: ws.createdAt,
          });
        }
      } catch {
        // Ignore corrupted entry
      }
    }
    return out.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  async getWorkspace({ userId, workspaceId }) {
    const fp = this._wsFile(userId, workspaceId);
    if (!fp || !fs.existsSync(fp)) return null;
    const ws = JSON.parse(fs.readFileSync(fp, 'utf8'));
    if (ws.userId !== userId) return null;
    return ws;
  }

  async createWorkspace({ userId, name, entrypoint = 'main.py', files = null }) {
    const existing = await this.listWorkspaces({ userId });
    if (existing.length >= MAX_WORKSPACES_PER_USER) {
      return { ok: false, status: 403, error: `Maximum ${MAX_WORKSPACES_PER_USER} workspaces per user.` };
    }
    const nameCheck = validateWorkspaceName(name);
    if (!nameCheck.ok) return { ok: false, status: 400, error: nameCheck.error };

    const epCheck = validateWorkspacePath(entrypoint);
    if (!epCheck.ok) return { ok: false, status: 400, error: epCheck.error };

    const initialFiles = Array.isArray(files) && files.length > 0
      ? files
      : [{ path: epCheck.path, content: DEFAULT_MAIN_PY }];
    const filesCheck = validateWorkspaceFiles(initialFiles);
    if (!filesCheck.ok) return { ok: false, status: 400, error: filesCheck.error };

    const hasEntrypoint = filesCheck.files.some((f) => f.path === epCheck.path);
    const resolvedEp = hasEntrypoint ? epCheck.path : filesCheck.files[0].path;
    const nowIso = new Date(this.nowFn()).toISOString();
    const ws = {
      id: crypto.randomUUID(),
      userId,
      name: nameCheck.name,
      entrypoint: resolvedEp,
      version: 1,
      files: filesCheck.files,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const fp = this._wsFile(userId, ws.id);
    atomicWriteJson(fp, ws);
    return { ok: true, status: 201, workspace: ws };
  }

  async saveWorkspace({ userId, workspaceId, expectedVersion, name, entrypoint, files }) {
    const current = await this.getWorkspace({ userId, workspaceId });
    if (!current) {
      return { ok: false, status: 404, error: 'Workspace not found.' };
    }
    if (Number.isFinite(expectedVersion) && expectedVersion !== current.version) {
      return {
        ok: false,
        status: 409,
        error: 'Workspace version conflict. Please reload before saving.',
        currentVersion: current.version,
      };
    }

    let nextName = current.name;
    if (name !== undefined) {
      const nc = validateWorkspaceName(name);
      if (!nc.ok) return { ok: false, status: 400, error: nc.error };
      nextName = nc.name;
    }

    let nextFiles = current.files;
    if (files !== undefined) {
      const fc = validateWorkspaceFiles(files);
      if (!fc.ok) return { ok: false, status: 400, error: fc.error };
      nextFiles = fc.files;
    }

    let nextEp = current.entrypoint;
    if (entrypoint !== undefined) {
      const ec = validateWorkspacePath(entrypoint);
      if (!ec.ok) return { ok: false, status: 400, error: ec.error };
      nextEp = ec.path;
    }
    if (!nextFiles.some((f) => f.path === nextEp)) {
      nextEp = nextFiles[0].path;
    }

    const updated = {
      ...current,
      name: nextName,
      entrypoint: nextEp,
      files: nextFiles,
      version: current.version + 1,
      updatedAt: new Date(this.nowFn()).toISOString(),
    };
    const fp = this._wsFile(userId, workspaceId);
    atomicWriteJson(fp, updated);
    return { ok: true, status: 200, workspace: updated };
  }

  async deleteWorkspace({ userId, workspaceId }) {
    const current = await this.getWorkspace({ userId, workspaceId });
    if (!current) return { ok: false, status: 404, error: 'Workspace not found.' };
    const fp = this._wsFile(userId, workspaceId);
    if (fp && fs.existsSync(fp)) fs.unlinkSync(fp);
    return { ok: true, status: 200 };
  }
}

export class SupabaseWorkspaceStore {
  constructor({ supabaseClient, nowFn = Date.now }) {
    this.client = supabaseClient;
    this.nowFn = nowFn;
  }

  async listWorkspaces({ userId, accessToken }) {
    const res = await this.client.selectTable('user_workspaces', {
      accessToken,
      query: `user_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc`,
    });
    if (!res.ok || !Array.isArray(res.data)) return [];
    return res.data.map((w) => ({
      id: w.id,
      name: w.name,
      entrypoint: w.entrypoint,
      version: w.version,
      createdAt: w.created_at,
      updatedAt: w.updated_at,
    }));
  }

  async getWorkspace({ userId, workspaceId, accessToken }) {
    const res = await this.client.selectTable('user_workspaces', {
      accessToken,
      query: `id=eq.${encodeURIComponent(workspaceId)}&user_id=eq.${encodeURIComponent(userId)}`,
    });
    const w = res.ok && Array.isArray(res.data) ? res.data[0] : null;
    if (!w) return null;
    const filesRes = await this.client.selectTable('workspace_files', {
      accessToken,
      query: `workspace_id=eq.${encodeURIComponent(workspaceId)}&user_id=eq.${encodeURIComponent(userId)}`,
    });
    const files = filesRes.ok && Array.isArray(filesRes.data)
      ? filesRes.data.map((f) => ({ path: f.path, content: f.content, sizeBytes: f.size_bytes }))
      : [];
    return {
      id: w.id,
      userId: w.user_id,
      name: w.name,
      entrypoint: w.entrypoint,
      version: w.version,
      files,
      createdAt: w.created_at,
      updatedAt: w.updated_at,
    };
  }

  async createWorkspace({ userId, accessToken, name, entrypoint = 'main.py', files = null }) {
    const existing = await this.listWorkspaces({ userId, accessToken });
    if (existing.length >= MAX_WORKSPACES_PER_USER) {
      return { ok: false, status: 403, error: `Maximum ${MAX_WORKSPACES_PER_USER} workspaces per user.` };
    }
    const nameCheck = validateWorkspaceName(name);
    if (!nameCheck.ok) return { ok: false, status: 400, error: nameCheck.error };

    const epCheck = validateWorkspacePath(entrypoint);
    if (!epCheck.ok) return { ok: false, status: 400, error: epCheck.error };

    const initialFiles = Array.isArray(files) && files.length > 0
      ? files
      : [{ path: epCheck.path, content: DEFAULT_MAIN_PY }];
    const filesCheck = validateWorkspaceFiles(initialFiles);
    if (!filesCheck.ok) return { ok: false, status: 400, error: filesCheck.error };

    const resolvedEp = filesCheck.files.some((f) => f.path === epCheck.path)
      ? epCheck.path
      : filesCheck.files[0].path;
    const nowIso = new Date(this.nowFn()).toISOString();
    const id = crypto.randomUUID();

    const wsRes = await this.client.upsertTable(
      'user_workspaces',
      {
        id,
        user_id: userId,
        name: nameCheck.name,
        entrypoint: resolvedEp,
        version: 1,
        created_at: nowIso,
        updated_at: nowIso,
      },
      { accessToken, onConflict: 'id' }
    );
    if (!wsRes.ok) return { ok: false, status: wsRes.status || 500, error: 'Failed to create workspace.' };

    const fileRows = filesCheck.files.map((f) => ({
      workspace_id: id,
      user_id: userId,
      path: f.path,
      content: f.content,
      size_bytes: f.sizeBytes,
      updated_at: nowIso,
    }));
    const fRes = await this.client.upsertTable('workspace_files', fileRows, {
      accessToken,
      onConflict: 'workspace_id,path',
    });
    if (!fRes.ok) return { ok: false, status: fRes.status || 500, error: 'Failed to save workspace files.' };

    return {
      ok: true,
      status: 201,
      workspace: {
        id,
        userId,
        name: nameCheck.name,
        entrypoint: resolvedEp,
        version: 1,
        files: filesCheck.files,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    };
  }

  async saveWorkspace({ userId, accessToken, workspaceId, expectedVersion, name, entrypoint, files }) {
    const current = await this.getWorkspace({ userId, workspaceId, accessToken });
    if (!current) return { ok: false, status: 404, error: 'Workspace not found.' };
    if (Number.isFinite(expectedVersion) && expectedVersion !== current.version) {
      return {
        ok: false,
        status: 409,
        error: 'Workspace version conflict. Please reload before saving.',
        currentVersion: current.version,
      };
    }

    let nextName = current.name;
    if (name !== undefined) {
      const nc = validateWorkspaceName(name);
      if (!nc.ok) return { ok: false, status: 400, error: nc.error };
      nextName = nc.name;
    }

    let nextFiles = current.files;
    if (files !== undefined) {
      const fc = validateWorkspaceFiles(files);
      if (!fc.ok) return { ok: false, status: 400, error: fc.error };
      nextFiles = fc.files;
    }

    let nextEp = current.entrypoint;
    if (entrypoint !== undefined) {
      const ec = validateWorkspacePath(entrypoint);
      if (!ec.ok) return { ok: false, status: 400, error: ec.error };
      nextEp = ec.path;
    }
    if (!nextFiles.some((f) => f.path === nextEp)) nextEp = nextFiles[0].path;

    const nowIso = new Date(this.nowFn()).toISOString();
    const nextVersion = current.version + 1;
    await this.client.patchTable('user_workspaces', {
      accessToken,
      query: `id=eq.${encodeURIComponent(workspaceId)}&user_id=eq.${encodeURIComponent(userId)}`,
      body: { name: nextName, entrypoint: nextEp, version: nextVersion, updated_at: nowIso },
    });

    if (files !== undefined) {
      await this.client.deleteTable('workspace_files', {
        accessToken,
        query: `workspace_id=eq.${encodeURIComponent(workspaceId)}&user_id=eq.${encodeURIComponent(userId)}`,
      });
      await this.client.upsertTable(
        'workspace_files',
        nextFiles.map((f) => ({
          workspace_id: workspaceId,
          user_id: userId,
          path: f.path,
          content: f.content,
          size_bytes: f.sizeBytes,
          updated_at: nowIso,
        })),
        { accessToken, onConflict: 'workspace_id,path' }
      );
    }

    return {
      ok: true,
      status: 200,
      workspace: {
        ...current,
        name: nextName,
        entrypoint: nextEp,
        files: nextFiles,
        version: nextVersion,
        updatedAt: nowIso,
      },
    };
  }

  async deleteWorkspace({ userId, accessToken, workspaceId }) {
    const res = await this.client.deleteTable('user_workspaces', {
      accessToken,
      query: `id=eq.${encodeURIComponent(workspaceId)}&user_id=eq.${encodeURIComponent(userId)}`,
    });
    if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) {
      return { ok: false, status: 404, error: 'Workspace not found.' };
    }
    return { ok: true, status: 200 };
  }
}
