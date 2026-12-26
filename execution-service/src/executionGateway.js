import crypto from 'node:crypto';
import http from 'node:http';
import { startDisposableContainerRun } from './containerManager.js';
import { probeDockerRuntime, selectContainerRuntime } from './runtimeProbe.js';
import { upgradeToWebSocket } from './wsServer.js';

function verifyJobToken(token, secret, nowMs = Date.now()) {
  if (typeof token !== 'string' || !token.includes('.')) {
    return { ok: false, error: 'Malformed token.' };
  }
  const [bodyB64, sigB64] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(bodyB64, 'utf8').digest();
  let actual;
  try {
    actual = Buffer.from(sigB64, 'base64url');
  } catch {
    return { ok: false, error: 'Bad signature.' };
  }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return { ok: false, error: 'Invalid signature.' };
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, error: 'Invalid payload.' };
  }
  if (!Number.isFinite(payload?.exp) || payload.exp <= Math.floor(nowMs / 1000)) {
    return { ok: false, error: 'Token expired.' };
  }
  return { ok: true, payload };
}

function timingSafeSecretEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function readJson(req, maxBytes = 320 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      raw += chunk.toString('utf8');
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function createExecutionGatewayServer({
  gatewaySecret,
  requireGvisor = process.env.REQUIRE_GVISOR === 'true',
  nodeEnv = process.env.NODE_ENV || 'development',
  wallTimeMs = 8_000,
  idleTimeoutMs = 10_000,
  maxWsLifetimeMs = 15_000,
  maxOutputBytes = 64 * 1024,
  probeFn = () => probeDockerRuntime(),
  runContainerFn = startDisposableContainerRun,
  nowFn = Date.now,
} = {}) {
  if (!gatewaySecret || String(gatewaySecret).length < 16) {
    throw new Error('gatewaySecret (min 16 chars) is required.');
  }

  const jobs = new Map(); // jobId -> { jobId, userId, workspaceId, entrypoint, files, createdAtMs, activeRun, started }

  const resolveRuntime = () => selectContainerRuntime({ probeResult: probeFn(), requireGvisor, nodeEnv });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');

    if (url.pathname === '/health' && req.method === 'GET') {
      const rt = resolveRuntime();
      return sendJson(res, 200, {
        ok: rt.ok,
        containerReady: rt.containerReady,
        runtimeMode: rt.runtimeMode,
        gvisorVerified: rt.gvisorVerified,
        reason: rt.reason || null,
        errorCode: rt.errorCode || null,
      });
    }

    if (url.pathname === '/internal/jobs' && req.method === 'POST') {
      const provided = String(req.headers['x-simular-gateway-secret'] || '');
      if (!timingSafeSecretEqual(provided, gatewaySecret)) {
        return sendJson(res, 401, { error: { code: 'UNAUTHORIZED_GATEWAY', message: 'Invalid gateway secret.' } });
      }
      const rt = resolveRuntime();
      if (!rt.ok) {
        return sendJson(res, 503, {
          error: { code: rt.errorCode || 'RUNTIME_UNAVAILABLE', message: rt.reason },
        });
      }

      let body;
      try {
        body = await readJson(req);
      } catch (err) {
        return sendJson(res, err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400, {
          error: { message: err.message },
        });
      }

      const { jobId, userId, workspaceId, entrypoint = 'main.py', files } = body || {};
      if (!jobId || !userId || !workspaceId || !Array.isArray(files) || files.length === 0) {
        return sendJson(res, 400, { error: { message: 'Missing required job fields.' } });
      }

      // Limit 1 active/queued job per user on the execution host
      for (const existing of jobs.values()) {
        if (existing.userId === userId && !existing.finished) {
          return sendJson(res, 429, {
            error: { code: 'CONCURRENT_LIMIT', message: 'User already has an active container job.' },
          });
        }
      }

      jobs.set(jobId, {
        jobId,
        userId,
        workspaceId,
        entrypoint,
        files,
        runtime: rt.runtime,
        runtimeMode: rt.runtimeMode,
        gvisorVerified: rt.gvisorVerified,
        createdAtMs: nowFn(),
        started: false,
        finished: false,
        activeRun: null,
      });

      return sendJson(res, 201, {
        jobId,
        runtimeMode: rt.runtimeMode,
        gvisorVerified: rt.gvisorVerified,
      });
    }

    const stopMatch = url.pathname.match(/^\/internal\/jobs\/([^/]+)\/stop$/);
    if (stopMatch && req.method === 'POST') {
      const provided = String(req.headers['x-simular-gateway-secret'] || '');
      if (!timingSafeSecretEqual(provided, gatewaySecret)) {
        return sendJson(res, 401, { error: { code: 'UNAUTHORIZED_GATEWAY', message: 'Invalid gateway secret.' } });
      }
      const jobId = decodeURIComponent(stopMatch[1]);
      const body = await readJson(req, 8 * 1024).catch(() => ({}));
      const job = jobs.get(jobId);
      if (!job || (body?.userId && job.userId !== body.userId)) {
        return sendJson(res, 403, { error: { code: 'FORBIDDEN_JOB', message: 'Job not found or ownership mismatch.' } });
      }
      job.activeRun?.stop?.('STOPPED_BY_USER');
      job.finished = true;
      jobs.delete(jobId);
      return sendJson(res, 200, { stopped: true, jobId });
    }

    return sendJson(res, 404, { error: { message: 'Not found.' } });
  });

  server.on('upgrade', (req, socket) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const wsMatch = url.pathname.match(/^\/ws\/jobs\/([^/]+)$/);
    if (!wsMatch) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    const jobId = decodeURIComponent(wsMatch[1]);
    const token = url.searchParams.get('token') || '';
    const verified = verifyJobToken(token, gatewaySecret, nowFn());
    if (!verified.ok) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const job = jobs.get(jobId);
    if (!job || job.started || job.finished) {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    // Strict cross-user / cross-job binding check
    if (verified.payload.jobId !== job.jobId || verified.payload.userId !== job.userId) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    job.started = true;
    let idleTimer = null;
    let lifetimeTimer = null;
    let ws = null;

    const clearTimers = () => {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      if (lifetimeTimer) { clearTimeout(lifetimeTimer); lifetimeTimer = null; }
    };

    const touchIdle = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        job.activeRun?.stop?.('IDLE_TIMEOUT');
        ws?.close(4008, 'Idle timeout');
      }, idleTimeoutMs);
      idleTimer.unref?.();
    };

    ws = upgradeToWebSocket(req, socket, {
      onMessage(rawText) {
        touchIdle();
        let msg;
        try {
          msg = JSON.parse(rawText);
        } catch {
          return;
        }
        if (msg?.type === 'stdin' && typeof msg.data === 'string') {
          job.activeRun?.writeStdin?.(msg.data);
        } else if (msg?.type === 'eof') {
          job.activeRun?.endStdin?.();
        } else if (msg?.type === 'stop') {
          job.activeRun?.stop?.('STOPPED_BY_USER');
        }
      },
      onClose() {
        clearTimers();
        if (!job.finished) {
          job.activeRun?.stop?.('DISCONNECTED');
          job.finished = true;
        }
        jobs.delete(jobId);
      },
    });

    if (!ws) {
      jobs.delete(jobId);
      return;
    }

    touchIdle();
    lifetimeTimer = setTimeout(() => {
      job.activeRun?.stop?.('MAX_LIFETIME');
      ws.close(4008, 'Max connection lifetime reached');
    }, maxWsLifetimeMs);
    lifetimeTimer.unref?.();

    ws.sendJson({
      type: 'status',
      state: 'starting',
      runtimeMode: job.runtimeMode,
      gvisorVerified: job.gvisorVerified,
    });

    const run = runContainerFn({
      jobId: job.jobId,
      files: job.files,
      entrypoint: job.entrypoint,
      runtime: job.runtime,
      wallTimeMs,
      maxOutputBytes,
      nowFn,
      onStdout(data) {
        touchIdle();
        ws.sendJson({ type: 'stdout', data });
      },
      onStderr(data) {
        touchIdle();
        ws.sendJson({ type: 'stderr', data });
      },
      onExit(result) {
        job.finished = true;
        clearTimers();
        ws.sendJson({ type: 'exit', ...result });
        jobs.delete(jobId);
        setTimeout(() => ws.close(1000, 'completed'), 10).unref?.();
      },
    });

    job.activeRun = run;
    ws.sendJson({
      type: 'status',
      state: 'running',
      startupMs: run.startupMs,
      runtimeMode: job.runtimeMode,
    });
  });

  return {
    server,
    getJobCount: () => jobs.size,
  };
}
