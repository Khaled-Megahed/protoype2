import crypto from 'node:crypto';
import { validateCsrfOrigin } from '../auth/cookieUtils.js';
import { resolveServerPrincipal } from '../auth/serverPrincipalResolver.js';
import { enforceGuestAndIpLimit } from '../guest/rateLimiter.js';
import { DiskWorkspaceStore, SupabaseWorkspaceStore } from './workspaceStore.js';
import { signJobToken, resolveExecutionGatewaySecret } from './jobToken.js';
import { validateWorkspacePath } from './workspaceValidation.js';

const activeJobsByOwner = new Map(); // ownerId -> Set(jobId)
const jobRegistry = new Map(); // jobId -> { ownerId, workspaceId, createdAtMs }

let defaultDiskStore = null;

export function getWorkspaceStore(bffRuntime) {
  if (bffRuntime?.accountFirst && bffRuntime?.authMode === 'supabase' && bffRuntime.supabaseClient) {
    return new SupabaseWorkspaceStore({ supabaseClient: bffRuntime.supabaseClient });
  }
  if (!defaultDiskStore) {
    defaultDiskStore = new DiskWorkspaceStore();
  }
  return defaultDiskStore;
}

export function resetIdeStateForTests() {
  activeJobsByOwner.clear();
  jobRegistry.clear();
}

function jsonReply(status, body, extraHeaders = {}) {
  return {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
    body,
  };
}

function withCookie(reply, setCookie) {
  if (!setCookie) return reply;
  return {
    ...reply,
    headers: { ...(reply.headers || {}), 'Set-Cookie': setCookie },
  };
}

function parseJsonBody(rawBody, maxBytes = 320 * 1024) {
  if (rawBody && typeof rawBody === 'object' && !Buffer.isBuffer(rawBody)) {
    return { ok: true, data: rawBody };
  }
  const str = typeof rawBody === 'string' ? rawBody : '';
  if (Buffer.byteLength(str, 'utf8') > maxBytes) {
    return { ok: false, status: 413, message: 'Payload too large.' };
  }
  try {
    return { ok: true, data: JSON.parse(str || '{}') };
  } catch {
    return { ok: false, status: 400, message: 'Invalid JSON body.' };
  }
}

export async function handleWorkspacesCollection(req, rawBody, deps) {
  const method = String(req.method || 'GET').toUpperCase();
  let parsedBody = null;
  if (method === 'POST') {
    const parsed = parseJsonBody(rawBody);
    if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });
    parsedBody = parsed.data;
  }

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const store = deps.workspaceStore || getWorkspaceStore(deps.bff);

  if (method === 'GET') {
    const workspaces = await store.listWorkspaces({
      userId: principal.principalId,
      accessToken: principal.accessToken,
    });
    return jsonReply(200, {
      workspaces,
      principalType: principal.principalType,
      ownerId: principal.principalId,
    });
  }

  if (method === 'POST') {
    const csrf = validateCsrfOrigin(req);
    if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

    const created = await store.createWorkspace({
      userId: principal.principalId,
      accessToken: principal.accessToken,
      name: parsedBody?.name,
      entrypoint: parsedBody?.entrypoint || 'main.py',
      files: parsedBody?.files,
    });
    if (!created.ok) {
      return jsonReply(created.status, { error: { message: created.error } });
    }
    return jsonReply(201, { workspace: created.workspace });
  }

  return jsonReply(405, { error: { message: 'Method not allowed.' } });
}

export async function handleWorkspaceById(req, workspaceId, rawBody, deps) {
  const method = String(req.method || 'GET').toUpperCase();
  let parsedBody = null;
  if (method === 'PUT' || method === 'PATCH') {
    const parsed = parseJsonBody(rawBody);
    if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });
    parsedBody = parsed.data;
  }

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const store = deps.workspaceStore || getWorkspaceStore(deps.bff);

  if (method === 'GET') {
    const workspace = await store.getWorkspace({
      userId: principal.principalId,
      workspaceId,
      accessToken: principal.accessToken,
    });
    if (!workspace) {
      return jsonReply(404, { error: { message: 'Workspace not found.' } });
    }
    return jsonReply(200, { workspace });
  }

  if (method === 'PUT' || method === 'PATCH') {
    const csrf = validateCsrfOrigin(req);
    if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

    const saved = await store.saveWorkspace({
      userId: principal.principalId,
      accessToken: principal.accessToken,
      workspaceId,
      expectedVersion: parsedBody?.expectedVersion,
      name: parsedBody?.name,
      entrypoint: parsedBody?.entrypoint,
      files: parsedBody?.files,
    });
    if (!saved.ok) {
      return jsonReply(saved.status, { error: { message: saved.error, currentVersion: saved.currentVersion } });
    }
    return jsonReply(200, { workspace: saved.workspace });
  }

  if (method === 'DELETE') {
    const csrf = validateCsrfOrigin(req, { requireJsonContentType: false });
    if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

    const deleted = await store.deleteWorkspace({
      userId: principal.principalId,
      accessToken: principal.accessToken,
      workspaceId,
    });
    if (!deleted.ok) {
      return jsonReply(deleted.status, { error: { message: deleted.error } });
    }
    return jsonReply(200, { deleted: true });
  }

  return jsonReply(405, { error: { message: 'Method not allowed.' } });
}

export async function handleIdeStatus(deps) {
  const execUrl = String(deps?.executionServiceUrl || process.env.EXECUTION_SERVICE_URL || '').replace(/\/+$/, '');
  if (!execUrl) {
    return jsonReply(200, {
      containerReady: false,
      runtimeMode: 'unavailable',
      gvisorVerified: false,
      reason: 'EXECUTION_SERVICE_URL is not configured. Using local Pyodide fallback until Linux execution host is running.',
      pyodideFallbackAvailable: true,
    });
  }

  const fetchImpl = deps?.fetchImpl || fetch;
  try {
    const res = await fetchImpl(`${execUrl}/health`, {
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(2000) : undefined,
    });
    if (!res.ok) {
      return jsonReply(200, {
        containerReady: false,
        runtimeMode: 'unavailable',
        gvisorVerified: false,
        reason: `Execution service returned HTTP ${res.status}.`,
        pyodideFallbackAvailable: true,
      });
    }
    const health = await res.json();
    return jsonReply(200, {
      containerReady: Boolean(health?.containerReady),
      runtimeMode: health?.runtimeMode || 'unavailable',
      gvisorVerified: Boolean(health?.gvisorVerified),
      reason: health?.reason || null,
      pyodideFallbackAvailable: true,
    });
  } catch {
    return jsonReply(200, {
      containerReady: false,
      runtimeMode: 'unavailable',
      gvisorVerified: false,
      reason: 'Execution service is unreachable.',
      pyodideFallbackAvailable: true,
    });
  }
}

export async function handleCreateIdeJob(req, rawBody, deps) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody, 256 * 1024);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const workspaceId = String(parsed.data?.workspaceId || '').trim();
  if (!workspaceId) {
    return jsonReply(400, { error: { message: 'workspaceId is required.' } });
  }

  const nowMs = (deps.nowFn || Date.now)();
  const ideCfg = deps.bff?.quotaConfig?.ide || { sessionPerMin: 15, ipPerMin: 30, maxConcurrentPerGuest: 1 };

  if (deps.bff?.rateLimiter) {
    const rate = enforceGuestAndIpLimit({
      limiter: deps.bff.rateLimiter,
      scope: 'ide',
      principalId: principal.principalId,
      ipHash: principal.ipHash || 'account',
      sessionLimit: ideCfg.sessionPerMin,
      sessionWindowMs: 60 * 1000,
      ipLimit: ideCfg.ipPerMin,
      ipWindowMs: 60 * 1000,
    });
    if (!rate.allowed) {
      return withCookie(
        jsonReply(
          429,
          {
            error: { code: rate.reason, message: 'Too many execution requests. Please wait a moment.' },
            quota: rate.quota,
          },
          { 'Retry-After': String(rate.retryAfterSec || 60) }
        ),
        principal.setCookie
      );
    }
  }

  const activeSet = activeJobsByOwner.get(principal.principalId) || new Set();
  for (const id of [...activeSet]) {
    const rec = jobRegistry.get(id);
    if (!rec || nowMs - rec.createdAtMs > 60_000) activeSet.delete(id);
  }
  if (activeSet.size >= (ideCfg.maxConcurrentPerGuest || 1)) {
    return withCookie(
      jsonReply(429, { error: { code: 'CONCURRENT_LIMIT', message: 'Another execution job is already active.' } }),
      principal.setCookie
    );
  }

  const store = deps.workspaceStore || getWorkspaceStore(deps.bff);
  const workspace = await store.getWorkspace({
    userId: principal.principalId,
    workspaceId,
    accessToken: principal.accessToken,
  });
  if (!workspace) {
    return withCookie(
      jsonReply(404, { error: { code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found.' } }),
      principal.setCookie
    );
  }

  const requestedEp = parsed.data?.entrypoint || workspace.entrypoint || 'main.py';
  const epCheck = validateWorkspacePath(requestedEp);
  if (!epCheck.ok) {
    return withCookie(jsonReply(400, { error: { message: epCheck.error } }), principal.setCookie);
  }

  const execUrl = String(deps?.executionServiceUrl || process.env.EXECUTION_SERVICE_URL || '').replace(/\/+$/, '');
  if (!execUrl) {
    return withCookie(
      jsonReply(503, {
        fallbackRecommended: true,
        error: {
          code: 'EXECUTION_SERVICE_UNAVAILABLE',
          message: 'Container execution service is not configured. Use Pyodide fallback for local execution.',
        },
      }),
      principal.setCookie
    );
  }

  const jobId = crypto.randomUUID();
  const secret = resolveExecutionGatewaySecret(process.env, deps.gatewaySecret || null);
  const signed = signJobToken(
    { jobId, userId: principal.principalId, workspaceId, entrypoint: epCheck.path },
    { secret, ttlSec: 60, nowMs }
  );

  const fetchImpl = deps.fetchImpl || fetch;
  let gatewayRes;
  try {
    gatewayRes = await fetchImpl(`${execUrl}/internal/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-simular-gateway-secret': secret,
      },
      body: JSON.stringify({
        jobId,
        userId: principal.principalId,
        workspaceId,
        entrypoint: epCheck.path,
        files: workspace.files,
      }),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined,
    });
  } catch {
    return withCookie(
      jsonReply(503, {
        fallbackRecommended: true,
        error: {
          code: 'EXECUTION_SERVICE_UNREACHABLE',
          message: 'Container execution service is unreachable. Use Pyodide fallback.',
        },
      }),
      principal.setCookie
    );
  }

  if (!gatewayRes.ok) {
    const errBody = await gatewayRes.json().catch(() => null);
    return withCookie(
      jsonReply(gatewayRes.status >= 400 ? gatewayRes.status : 502, {
        fallbackRecommended: gatewayRes.status >= 500,
        error: {
          code: errBody?.error?.code || 'GATEWAY_REJECTED',
          message: errBody?.error?.message || 'Execution gateway rejected job creation.',
        },
      }),
      principal.setCookie
    );
  }

  const gatewayData = await gatewayRes.json();
  activeSet.add(jobId);
  activeJobsByOwner.set(principal.principalId, activeSet);
  jobRegistry.set(jobId, { ownerId: principal.principalId, workspaceId, createdAtMs: nowMs });

  const wsBase = execUrl.replace(/^http/i, 'ws');
  return withCookie(
    jsonReply(201, {
      jobId,
      wsUrl: `${wsBase}/ws/jobs/${encodeURIComponent(jobId)}?token=${encodeURIComponent(signed.token)}`,
      expiresAt: signed.expiresAt,
      runtimeMode: gatewayData?.runtimeMode || 'unknown',
      gvisorVerified: Boolean(gatewayData?.gvisorVerified),
    }),
    principal.setCookie
  );
}

export async function handleStopIdeJob(req, rawBody, deps) {
  const csrf = validateCsrfOrigin(req);
  if (!csrf.ok) return jsonReply(csrf.status, { error: { message: csrf.message } });

  const parsed = parseJsonBody(rawBody, 8 * 1024);
  if (!parsed.ok) return jsonReply(parsed.status, { error: { message: parsed.message } });

  const principal = await resolveServerPrincipal(req, deps.bff, { parsedBody: parsed.data });
  if (!principal.ok) return jsonReply(principal.status, principal.body, principal.headers);

  const jobId = String(parsed.data?.jobId || '').trim();
  const record = jobRegistry.get(jobId);
  if (!record || record.ownerId !== principal.principalId) {
    return withCookie(
      jsonReply(403, { error: { code: 'FORBIDDEN_JOB', message: 'Cannot stop a job you do not own.' } }),
      principal.setCookie
    );
  }

  const activeSet = activeJobsByOwner.get(principal.principalId);
  if (activeSet) activeSet.delete(jobId);
  jobRegistry.delete(jobId);

  const execUrl = String(deps?.executionServiceUrl || process.env.EXECUTION_SERVICE_URL || '').replace(/\/+$/, '');
  if (execUrl) {
    const secret = resolveExecutionGatewaySecret(process.env, deps.gatewaySecret || null);
    const fetchImpl = deps.fetchImpl || fetch;
    await fetchImpl(`${execUrl}/internal/jobs/${encodeURIComponent(jobId)}/stop`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-simular-gateway-secret': secret,
      },
      body: JSON.stringify({ userId: principal.principalId }),
    }).catch(() => {});
  }

  return withCookie(jsonReply(200, { stopped: true, jobId }), principal.setCookie);
}
