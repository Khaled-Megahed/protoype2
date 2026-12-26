import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { handleAuthRegister } from '../server/auth/authBffCore.js';
import { createMockSupabaseServer } from '../server/auth/mockSupabaseServer.js';
import { MemorySessionStore } from '../server/auth/sessionStore.js';
import { SupabaseAuthClient } from '../server/auth/supabaseAuthClient.js';
import {
  handleCreateIdeJob,
  handleStopIdeJob,
  handleWorkspaceById,
  handleWorkspacesCollection,
  resetIdeStateForTests,
} from '../server/ide/ideBffCore.js';
import { signJobToken, verifyJobToken } from '../server/ide/jobToken.js';
import { DiskWorkspaceStore } from '../server/ide/workspaceStore.js';
import {
  MAX_FILE_BYTES,
  MAX_FILES_PER_WORKSPACE,
  validateWorkspaceFiles,
  validateWorkspacePath,
} from '../server/ide/workspaceValidation.js';

function makeReq(method, { cookie = '', host = 'localhost:5173', origin = 'http://localhost:5173' } = {}) {
  return {
    method,
    headers: { host, origin, cookie, 'content-type': 'application/json' },
  };
}

function cookiePair(res) {
  return String(res.headers['Set-Cookie'] || '').split(';')[0];
}

describe('Phase 2: Workspace Storage, Path Validation & Job Tokens', () => {
  const tempDirs = [];

  afterEach(() => {
    resetIdeStateForTests();
    while (tempDirs.length) {
      fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  function setupDeps() {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-ws-test-'));
    tempDirs.push(tmp);
    const mock = createMockSupabaseServer();
    const bff = {
      configured: true,
      authEnabled: true,
      accountFirst: true,
      authMode: 'local-dev-mock',
      isProd: false,
      supabaseClient: new SupabaseAuthClient({
        supabaseUrl: mock.supabaseUrl,
        supabaseAnonKey: mock.supabaseAnonKey,
        fetchImpl: mock.fetchImpl,
      }),
      sessionStore: new MemorySessionStore(),
      nowFn: Date.now,
    };
    const workspaceStore = new DiskWorkspaceStore({ rootDir: tmp });
    return { bff, workspaceStore, tmp, gatewaySecret: 'test-gateway-secret-min-16-chars' };
  }

  it('rejects path traversal, null bytes, dotfiles, oversized files, and excess file counts', () => {
    for (const bad of ['../etc/passwd', '/etc/passwd', 'a/../b.py', 'a\\b.py', '.env', 'dir/.hidden.py', 'bad\0.py', 'a//b.py']) {
      assert.equal(validateWorkspacePath(bad).ok, false, `Expected ${bad} to be rejected`);
    }
    assert.equal(validateWorkspacePath('main.py').ok, true);
    assert.equal(validateWorkspacePath('src/utils_1.py').ok, true);

    assert.equal(validateWorkspaceFiles([{ path: 'big.py', content: 'x'.repeat(MAX_FILE_BYTES + 1) }]).ok, false);
    const tooMany = Array.from({ length: MAX_FILES_PER_WORKSPACE + 1 }, (_, i) => ({ path: `f${i}.py`, content: 'x' }));
    assert.equal(validateWorkspaceFiles(tooMany).ok, false);
  });

  it('enforces CRUD, optimistic concurrency (409), persistence, and cross-user isolation', async () => {
    const deps = setupDeps();
    const regA = await handleAuthRegister(makeReq('POST'), JSON.stringify({ email: 'a@sim.edu', password: 'Password123!', displayName: 'A' }), deps.bff);
    const regB = await handleAuthRegister(makeReq('POST'), JSON.stringify({ email: 'b@sim.edu', password: 'Password123!', displayName: 'B' }), deps.bff);
    const cA = cookiePair(regA);
    const cB = cookiePair(regB);

    // Unauthenticated blocked in dormant account-first mode
    const anon = await handleWorkspacesCollection(makeReq('GET'), '', { ...deps, allowGuest: false });
    assert.equal(anon.status, 401);

    // Create workspace for A
    const created = await handleWorkspacesCollection(
      makeReq('POST', { cookie: cA }),
      JSON.stringify({ name: 'Lab 1', entrypoint: 'main.py', files: [{ path: 'main.py', content: 'print(1)' }] }),
      deps
    );
    assert.equal(created.status, 201);
    const wsId = created.body.workspace.id;

    // Save v1 -> v2
    const saved = await handleWorkspaceById(
      makeReq('PUT', { cookie: cA }),
      wsId,
      JSON.stringify({ expectedVersion: 1, files: [{ path: 'main.py', content: 'print(42)' }] }),
      deps
    );
    assert.equal(saved.status, 200);
    assert.equal(saved.body.workspace.version, 2);

    // Stale version conflict -> 409
    const stale = await handleWorkspaceById(
      makeReq('PUT', { cookie: cA }),
      wsId,
      JSON.stringify({ expectedVersion: 1, files: [{ path: 'main.py', content: 'print(99)' }] }),
      deps
    );
    assert.equal(stale.status, 409);

    // Cross-user access by B denied
    const bRead = await handleWorkspaceById(makeReq('GET', { cookie: cB }), wsId, '', deps);
    assert.equal(bRead.status, 404);
    const bSave = await handleWorkspaceById(
      makeReq('PUT', { cookie: cB }),
      wsId,
      JSON.stringify({ expectedVersion: 2, files: [{ path: 'main.py', content: 'hacked' }] }),
      deps
    );
    assert.equal(bSave.status, 404);
    const bDel = await handleWorkspaceById(makeReq('DELETE', { cookie: cB }), wsId, '', deps);
    assert.equal(bDel.status, 404);

    // Persistence survives new DiskWorkspaceStore instance
    const reopenedStore = new DiskWorkspaceStore({ rootDir: deps.tmp });
    const persisted = await reopenedStore.getWorkspace({ userId: regA.body.user.id, workspaceId: wsId });
    assert.equal(persisted.files[0].content, 'print(42)');
  });

  it('signs/verifies job tokens and rejects tampering, expiry, and cross-user job stop', async () => {
    const secret = 'super-secret-gateway-key-12345';
    const signed = signJobToken(
      { jobId: 'job-1', userId: 'user-a', workspaceId: 'ws-1', entrypoint: 'main.py' },
      { secret, ttlSec: 30, nowMs: 1_000_000 }
    );
    assert.equal(verifyJobToken(signed.token, { secret, nowMs: 1_010_000 }).ok, true);
    assert.equal(verifyJobToken(signed.token, { secret, nowMs: 1_040_000 }).ok, false, 'Expired token rejected');
    assert.equal(verifyJobToken(`${signed.token}x`, { secret, nowMs: 1_010_000 }).ok, false, 'Tampered token rejected');
    assert.equal(verifyJobToken(signed.token, { secret: 'wrong-secret-1234567890', nowMs: 1_010_000 }).ok, false);

    // Create IDE job for A, verify B cannot stop it
    const deps = setupDeps();
    const regA = await handleAuthRegister(makeReq('POST'), JSON.stringify({ email: 'ja@sim.edu', password: 'Password123!', displayName: 'JA' }), deps.bff);
    const regB = await handleAuthRegister(makeReq('POST'), JSON.stringify({ email: 'jb@sim.edu', password: 'Password123!', displayName: 'JB' }), deps.bff);
    const cA = cookiePair(regA);
    const cB = cookiePair(regB);
    const created = await handleWorkspacesCollection(makeReq('POST', { cookie: cA }), JSON.stringify({ name: 'J' }), deps);
    const wsId = created.body.workspace.id;

    const fakeFetch = async () => new Response(JSON.stringify({ runtimeMode: 'runc-dev-non-production', gvisorVerified: false }), { status: 201 });
    const jobRes = await handleCreateIdeJob(
      makeReq('POST', { cookie: cA }),
      JSON.stringify({ workspaceId: wsId }),
      { ...deps, executionServiceUrl: 'http://exec.local:4100', fetchImpl: fakeFetch }
    );
    assert.equal(jobRes.status, 201);
    const { jobId } = jobRes.body;

    const bStop = await handleStopIdeJob(
      makeReq('POST', { cookie: cB }),
      JSON.stringify({ jobId }),
      { ...deps, executionServiceUrl: 'http://exec.local:4100', fetchImpl: fakeFetch }
    );
    assert.equal(bStop.status, 403);
  });
});
