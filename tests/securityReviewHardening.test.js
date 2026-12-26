import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createMockSupabaseServer } from '../server/auth/mockSupabaseServer.js';
import { SupabaseSimoQuotaStore } from '../server/auth/simoQuota.js';
import { SupabaseAuthClient } from '../server/auth/supabaseAuthClient.js';

const ROOT = process.cwd();

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function listFilesRecursive(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

async function createClientAndUsers() {
  const mock = createMockSupabaseServer();
  const client = new SupabaseAuthClient({
    supabaseUrl: mock.supabaseUrl,
    supabaseAnonKey: mock.supabaseAnonKey,
    fetchImpl: mock.fetchImpl,
  });
  const regA = await client.signUp({ email: 'alice-sec@simular.edu', password: 'Password123!', displayName: 'Alice' });
  const regB = await client.signUp({ email: 'bob-sec@simular.edu', password: 'Password123!', displayName: 'Bob' });
  assert.equal(regA.ok, true);
  assert.equal(regB.ok, true);
  return {
    mock,
    client,
    alice: { id: regA.data.user.id, token: regA.data.access_token },
    bob: { id: regB.data.user.id, token: regB.data.access_token },
  };
}

describe('Final Security Review Hardening', () => {
  it('pins Monaco runtime loader to monaco-editor@0.58.0/min/vs and avoids raw HTML sinks in src/', () => {
    const codeEditor = readRepoFile('src/components/CodeEditor.jsx');
    assert.match(codeEditor, /import\s+Editor,\s*\{\s*loader\s*\}\s+from\s+'@monaco-editor\/react';/);
    assert.match(
      codeEditor,
      /export\s+const\s+MONACO_CDN_VS_PATH\s*=\s*'https:\/\/cdn\.jsdelivr\.net\/npm\/monaco-editor@0\.58\.0\/min\/vs';/
    );
    assert.match(codeEditor, /loader\.config\(\s*\{\s*paths:\s*\{\s*vs:\s*MONACO_CDN_VS_PATH,?\s*\},?\s*\}\s*\);/);
    assert.equal(codeEditor.includes('@latest'), false);

    const srcFiles = listFilesRecursive(path.join(ROOT, 'src')).filter((f) => /\.(jsx?|mjs|cjs)$/.test(f));
    for (const file of srcFiles) {
      const text = fs.readFileSync(file, 'utf8');
      assert.equal(text.includes('dangerouslySetInnerHTML'), false, `Unexpected dangerouslySetInnerHTML in ${file}`);
      assert.equal(/\.\s*innerHTML\s*=/.test(text), false, `Unexpected innerHTML assignment in ${file}`);
      assert.equal(/\.\s*outerHTML\s*=/.test(text), false, `Unexpected outerHTML assignment in ${file}`);
    }
  });

  it('blocks direct client writes to simo_daily_quotas and enforces atomic monotonic RPC consumption', async () => {
    const { client, alice, bob } = await createClientAndUsers();
    const today = new Date().toISOString().slice(0, 10);

    const directInsert = await client.upsertTable(
      'simo_daily_quotas',
      { user_id: alice.id, quota_date: today, used_count: 0 },
      { accessToken: alice.token, onConflict: 'user_id,quota_date' }
    );
    assert.equal(directInsert.status, 403);

    const directPatch = await client.patchTable('simo_daily_quotas', {
      accessToken: alice.token,
      query: `user_id=eq.${alice.id}&quota_date=eq.${today}`,
      body: { used_count: 0 },
    });
    assert.equal(directPatch.status, 403);

    const directDelete = await client.deleteTable('simo_daily_quotas', {
      accessToken: alice.token,
      query: `user_id=eq.${alice.id}&quota_date=eq.${today}`,
    });
    assert.equal(directDelete.status, 403);

    const quotaStore = new SupabaseSimoQuotaStore({ supabaseClient: client, limit: 2 });
    const c1 = await quotaStore.consume(alice.id, alice.token, 1);
    const c2 = await quotaStore.consume(alice.id, alice.token, 1);
    const c3 = await quotaStore.consume(alice.id, alice.token, 1);
    assert.equal(c1.allowed, true);
    assert.equal(c1.used, 1);
    assert.equal(c2.allowed, true);
    assert.equal(c2.used, 2);
    assert.equal(c3.allowed, false);
    assert.equal(c3.used, 2);

    const negRpc = await client.callRpc('consume_simo_daily_quota', { p_amount: -5, p_limit: 40 }, { accessToken: alice.token });
    assert.equal(negRpc.status, 400);

    const zeroRpc = await client.callRpc('consume_simo_daily_quota', { p_amount: 0, p_limit: 40 }, { accessToken: alice.token });
    assert.equal(zeroRpc.status, 400);

    const bobReadAlice = await client.selectTable('simo_daily_quotas', {
      accessToken: bob.token,
      query: `user_id=eq.${alice.id}`,
    });
    assert.equal(bobReadAlice.status, 200);
    assert.deepEqual(bobReadAlice.data, []);

    const bobConsume = await quotaStore.consume(bob.id, bob.token, 1);
    assert.equal(bobConsume.allowed, true);
    assert.equal(bobConsume.used, 1);
  });

  it('enforces parent-workspace ownership across workspace_files and ide_execution_jobs', async () => {
    const { client, alice, bob } = await createClientAndUsers();
    const wsId = '11111111-1111-4111-8111-111111111111';

    const wsCreate = await client.upsertTable(
      'user_workspaces',
      { id: wsId, user_id: alice.id, name: 'Alice Lab', entrypoint: 'main.py' },
      { accessToken: alice.token, onConflict: 'id' }
    );
    assert.equal(wsCreate.status, 201);

    const fileCreate = await client.upsertTable(
      'workspace_files',
      { workspace_id: wsId, user_id: alice.id, path: 'main.py', content: 'print(1)', size_bytes: 8 },
      { accessToken: alice.token, onConflict: 'workspace_id,path' }
    );
    assert.equal(fileCreate.status, 201);

    // Bob supplies his own user_id but targets Alice's workspace_id
    const bobAttachFile = await client.upsertTable(
      'workspace_files',
      { workspace_id: wsId, user_id: bob.id, path: 'pwn.py', content: 'x', size_bytes: 1 },
      { accessToken: bob.token, onConflict: 'workspace_id,path' }
    );
    assert.equal(bobAttachFile.status, 403);

    const bobAttachJob = await client.upsertTable(
      'ide_execution_jobs',
      { id: '22222222-2222-4222-8222-222222222222', workspace_id: wsId, user_id: bob.id, status: 'queued' },
      { accessToken: bob.token, onConflict: 'id' }
    );
    assert.equal(bobAttachJob.status, 403);

    const bobReadFiles = await client.selectTable('workspace_files', {
      accessToken: bob.token,
      query: `workspace_id=eq.${wsId}`,
    });
    assert.equal(bobReadFiles.status, 200);
    assert.deepEqual(bobReadFiles.data, []);

    const bobPatchFiles = await client.patchTable('workspace_files', {
      accessToken: bob.token,
      query: `workspace_id=eq.${wsId}`,
      body: { content: 'hacked' },
    });
    assert.equal(bobPatchFiles.status, 200);
    assert.deepEqual(bobPatchFiles.data, []);

    const bobDeleteFiles = await client.deleteTable('workspace_files', {
      accessToken: bob.token,
      query: `workspace_id=eq.${wsId}`,
    });
    assert.equal(bobDeleteFiles.status, 200);
    assert.deepEqual(bobDeleteFiles.data, []);

    // Alice still owns intact file
    const aliceRead = await client.selectTable('workspace_files', {
      accessToken: alice.token,
      query: `workspace_id=eq.${wsId}`,
    });
    assert.equal(aliceRead.data.length, 1);
    assert.equal(aliceRead.data[0].content, 'print(1)');
  });

  it('rejects client-forged Arena judge telemetry and direct edits/deletes', async () => {
    const { client, alice } = await createClientAndUsers();

    for (const extra of [
      { passed_count: 5 },
      { total_count: 5 },
      { runtime_ms: 12 },
      { judge_worker_id: 'fake-worker' },
      { judged_at: new Date().toISOString() },
    ]) {
      const bad = await client.upsertTable(
        'arena_submissions',
        {
          id: '33333333-3333-4333-8333-333333333333',
          user_id: alice.id,
          problem_id: 'balanced-brackets',
          problem_version: 1,
          source_code: 'def solve(x): return x',
          verdict: 'QUEUED_PENDING_JUDGE',
          ...extra,
        },
        { accessToken: alice.token, onConflict: 'id' }
      );
      assert.equal(bad.status, 403, `Expected 403 when injecting ${JSON.stringify(extra)}`);
    }

    const ok = await client.upsertTable(
      'arena_submissions',
      {
        id: '33333333-3333-4333-8333-333333333333',
        user_id: alice.id,
        problem_id: 'balanced-brackets',
        problem_version: 1,
        source_code: 'def solve(x): return x',
        verdict: 'QUEUED_PENDING_JUDGE',
      },
      { accessToken: alice.token, onConflict: 'id' }
    );
    assert.equal(ok.status, 201);

    const patch = await client.patchTable('arena_submissions', {
      accessToken: alice.token,
      query: 'id=eq.33333333-3333-4333-8333-333333333333',
      body: { verdict: 'AC' },
    });
    assert.equal(patch.status, 403);

    const del = await client.deleteTable('arena_submissions', {
      accessToken: alice.token,
      query: 'id=eq.33333333-3333-4333-8333-333333333333',
    });
    assert.equal(del.status, 403);
  });

  it('satisfies static SQL RLS, search_path, grant, and ownership invariants across migrations 0001..0005', () => {
    const migrations = [
      'supabase/migrations/0001_phase1_account_foundation.sql',
      'supabase/migrations/0002_phase2_workspaces_and_ide.sql',
      'supabase/migrations/0003_phase3_arena_problem_bank.sql',
      'supabase/migrations/0004_guest_sessions_ephemeral.sql',
      'supabase/migrations/0005_ranking_assessments_certificates.sql',
    ];
    const contents = Object.fromEntries(migrations.map((m) => [m, readRepoFile(m)]));
    const allSql = Object.values(contents).join('\n');

    // Every table enables and forces RLS
    const tables = [...allSql.matchAll(/create table if not exists public\.([a-z0-9_]+)/g)].map((m) => m[1]);
    assert.ok(tables.length >= 25, `Expected full table inventory, found ${tables.length}`);
    for (const table of tables) {
      assert.match(allSql, new RegExp(`alter table public\\.${table} enable row level security;`), `Missing ENABLE RLS on ${table}`);
      assert.match(allSql, new RegExp(`alter table public\\.${table} force row level security;`), `Missing FORCE RLS on ${table}`);
    }

    // Every SECURITY DEFINER function pins search_path = pg_catalog, public
    const secDefCount = (allSql.match(/security definer/g) || []).length;
    const pinnedCount = (allSql.match(/set search_path = pg_catalog, public/g) || []).length;
    assert.equal(pinnedCount, secDefCount, 'Every SECURITY DEFINER function must pin search_path = pg_catalog, public');

    // 0001 invariants
    const m1 = contents[migrations[0]];
    assert.equal(m1.includes('create policy "simo_daily_quotas_insert_own"'), false);
    assert.equal(m1.includes('create policy "simo_daily_quotas_update_own"'), false);
    assert.match(m1, /revoke insert, update, delete on table public\.simo_daily_quotas from anon, authenticated;/);
    assert.match(m1, /create or replace function public\.consume_simo_daily_quota\(/);
    assert.match(m1, /revoke all on function public\.consume_simo_daily_quota\(integer, integer\) from public, anon;/);
    assert.match(m1, /revoke all on function public\.bff_upsert_session\(text, uuid, text, timestamptz\) from public, anon;/);
    assert.equal((m1.match(/and s\.revoked_at is null\s+and s\.expires_at > now\(\);/g) || []).length, 2);

    for (const tbl of ['user_lesson_progress', 'user_learning_stats', 'user_mistakes', 'user_practice_history', 'user_saved_labs']) {
      assert.match(
        m1,
        new RegExp(`create policy "${tbl}_update_own"[\\s\\S]*?using \\(auth\\.uid\\(\\) = user_id and trust_tier <> 'tier3_verified'\\)`),
        `Missing tier3_verified guard on ${tbl} UPDATE USING`
      );
      assert.match(
        m1,
        new RegExp(`create policy "${tbl}_delete_own"[\\s\\S]*?using \\(auth\\.uid\\(\\) = user_id and trust_tier <> 'tier3_verified'\\);`),
        `Missing tier3_verified guard on ${tbl} DELETE USING`
      );
    }

    // 0002 invariants: all 4 workspace_files + both ide_execution_jobs policies verify parent workspace
    const m2 = contents[migrations[1]];
    for (const pol of [
      'workspace_files_select_own',
      'workspace_files_insert_own',
      'workspace_files_update_own',
      'workspace_files_delete_own',
      'ide_execution_jobs_select_own',
      'ide_execution_jobs_insert_own',
    ]) {
      assert.match(
        m2,
        new RegExp(`create policy "${pol}"[\\s\\S]*?from public\\.user_workspaces w`),
        `Missing parent workspace EXISTS check in ${pol}`
      );
    }

    // 0003 invariants
    const m3 = contents[migrations[2]];
    for (const field of ['passed_count is null', 'total_count is null', 'runtime_ms is null', 'judge_worker_id is null', 'judged_at is null']) {
      assert.ok(m3.includes(field), `Missing ${field} in 0003 submission insert policy`);
    }
    assert.match(m3, /from public\.arena_problems p[\s\S]*?p\.published_status = 'published'/);

    // 0004 invariants
    const m4 = contents[migrations[3]];
    assert.match(m4, /revoke all on function public\.purge_expired_guest_data\(\) from public, anon, authenticated;/);

    // 0005 invariants
    const m5 = contents[migrations[4]];
    assert.match(m5, /p_certificate_id is not null\s+and char_length\(p_certificate_id\) between 6 and 64/);
  });
});
