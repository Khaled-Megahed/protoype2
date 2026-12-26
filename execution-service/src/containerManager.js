import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_SANDBOX_IMAGE } from './runtimeProbe.js';

export const ALLOWED_IMAGES = new Set([DEFAULT_SANDBOX_IMAGE]);
export const DEFAULT_WALL_TIME_MS = 8_000;
export const DEFAULT_MEMORY_LIMIT = '128m';
export const DEFAULT_CPU_LIMIT = '1.0';
export const DEFAULT_PIDS_LIMIT = 32;
export const MAX_OUTPUT_BYTES = 64 * 1024;

const SAFE_REL_PATH_RE = /^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,95}$/;

export function validateStagingPath(rawPath) {
  if (typeof rawPath !== 'string' || rawPath.includes('\0') || rawPath.includes('\\')) {
    throw new Error('Unsafe path characters rejected.');
  }
  const clean = rawPath.trim();
  if (!clean || clean.startsWith('/') || clean.startsWith('.') || clean.includes('..') || clean.includes('//')) {
    throw new Error(`Unsafe workspace path rejected: ${rawPath}`);
  }
  if (!SAFE_REL_PATH_RE.test(clean)) {
    throw new Error(`Disallowed workspace path rejected: ${rawPath}`);
  }
  return clean;
}

export function buildHardenedDockerArgs({
  containerName,
  stagingDir,
  entrypoint = 'main.py',
  image = DEFAULT_SANDBOX_IMAGE,
  runtime = null,
  memoryLimit = DEFAULT_MEMORY_LIMIT,
  cpuLimit = DEFAULT_CPU_LIMIT,
  pidsLimit = DEFAULT_PIDS_LIMIT,
}) {
  if (!ALLOWED_IMAGES.has(image)) {
    throw new Error(`Disallowed container image: ${image}`);
  }
  if (!/^simular-run-[a-zA-Z0-9-]{8,48}$/.test(containerName)) {
    throw new Error('Invalid container name format.');
  }
  const safeEntry = validateStagingPath(entrypoint);

  const args = [
    'run',
    '--rm',
    '-i',
    '--name',
    containerName,
    '--network=none',
    '--read-only',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges:true',
    '--user=10001:10001',
    `--pids-limit=${pidsLimit}`,
    `--memory=${memoryLimit}`,
    `--memory-swap=${memoryLimit}`,
    `--cpus=${cpuLimit}`,
    '--tmpfs',
    '/tmp:rw,noexec,nosuid,size=16m',
    '-v',
    `${stagingDir}:/workspace:ro`,
    '-w',
    '/workspace',
  ];

  if (runtime === 'runsc') {
    args.push('--runtime=runsc');
  }

  args.push(image, 'python3', '-u', '-I', `/workspace/${safeEntry}`);
  return args;
}

function writeStagedWorkspace(stagingDir, files) {
  const resolvedRoot = path.resolve(stagingDir);
  fs.mkdirSync(resolvedRoot, { recursive: true });
  for (const file of files) {
    const rel = validateStagingPath(file.path);
    const full = path.resolve(resolvedRoot, rel);
    if (!full.startsWith(resolvedRoot + path.sep)) {
      throw new Error(`Staging path escaped root directory: ${rel}`);
    }
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, String(file.content ?? ''), 'utf8');
  }
}

function forceCleanup({ containerName, stagingDir, spawnImpl, removedContainers }) {
  if (removedContainers && containerName && !removedContainers.has(containerName)) {
    removedContainers.add(containerName);
    try {
      const killer = spawnImpl('docker', ['rm', '-f', containerName], {
        stdio: 'ignore',
        windowsHide: true,
      });
      killer?.on?.('error', () => {});
    } catch {
      // Best-effort docker cleanup
    }
  }
  if (stagingDir) {
    try {
      fs.rmSync(stagingDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup race
    }
  }
}

/**
 * Manages disposable per-run container execution with deterministic cleanup,
 * wall-time enforcement, output byte caps, stdin streaming, and timing metrics.
 */
export function startDisposableContainerRun({
  jobId,
  files,
  entrypoint = 'main.py',
  runtime = null,
  image = DEFAULT_SANDBOX_IMAGE,
  wallTimeMs = DEFAULT_WALL_TIME_MS,
  maxOutputBytes = MAX_OUTPUT_BYTES,
  memoryLimit = DEFAULT_MEMORY_LIMIT,
  cpuLimit = DEFAULT_CPU_LIMIT,
  pidsLimit = DEFAULT_PIDS_LIMIT,
  spawnImpl = spawn,
  nowFn = Date.now,
  onStdout = () => {},
  onStderr = () => {},
  onExit = () => {},
}) {
  const safeId = String(jobId || crypto.randomUUID()).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 32) || crypto.randomUUID().slice(0, 12);
  const containerName = `simular-run-${safeId}-${crypto.randomBytes(3).toString('hex')}`;
  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-job-'));
  const removedContainers = new Set();

  const startedAtMs = nowFn();
  let firstOutputMs = null;
  let totalOutputBytes = 0;
  let finished = false;
  let killReason = null;
  let child = null;
  let wallTimer = null;
  let stopTimer = null;

  const finish = (exitCode, signal = null, errorMessage = null) => {
    if (finished) return;
    finished = true;
    if (wallTimer) {
      clearTimeout(wallTimer);
      wallTimer = null;
    }
    if (stopTimer) {
      clearTimeout(stopTimer);
      stopTimer = null;
    }
    forceCleanup({ containerName, stagingDir, spawnImpl, removedContainers });
    const durationMs = Math.max(0, nowFn() - startedAtMs);
    onExit({
      exitCode: exitCode ?? null,
      signal,
      timedOut: killReason === 'TIME_LIMIT_EXCEEDED',
      outputLimitExceeded: killReason === 'OUTPUT_LIMIT_EXCEEDED',
      stopped: killReason === 'STOPPED_BY_USER' || killReason === 'DISCONNECTED',
      reason: killReason,
      error: errorMessage,
      durationMs,
      firstOutputMs,
      containerName,
      containerCleaned: true,
    });
  };

  const stop = (reason = 'STOPPED_BY_USER') => {
    if (finished) return;
    killReason = killReason || reason;
    try {
      child?.kill?.('SIGKILL');
    } catch {
      // Ignore
    }
    forceCleanup({ containerName, stagingDir, spawnImpl, removedContainers });
    // Ensure caller always receives terminal exit event even if mocked process hangs
    stopTimer = setTimeout(() => finish(null, 'SIGKILL', null), 20);
  };

  const writeStdin = (text) => {
    if (finished || !child?.stdin || child.stdin.destroyed) return false;
    try {
      child.stdin.write(String(text));
      return true;
    } catch {
      return false;
    }
  };

  const endStdin = () => {
    if (finished || !child?.stdin || child.stdin.destroyed) return;
    try {
      child.stdin.end();
    } catch {
      // Ignore
    }
  };

  try {
    writeStagedWorkspace(stagingDir, files);
    const dockerArgs = buildHardenedDockerArgs({
      containerName,
      stagingDir,
      entrypoint,
      image,
      runtime,
      memoryLimit,
      cpuLimit,
      pidsLimit,
    });

    const spawnStart = nowFn();
    child = spawnImpl('docker', dockerArgs, {
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      shell: false,
    });
    const startupMs = Math.max(0, nowFn() - spawnStart);

    wallTimer = setTimeout(() => {
      stop('TIME_LIMIT_EXCEEDED');
    }, wallTimeMs);

    const handleChunk = (streamName, chunk) => {
      if (finished) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      if (firstOutputMs === null) {
        firstOutputMs = Math.max(0, nowFn() - startedAtMs);
      }
      totalOutputBytes += buf.length;
      if (totalOutputBytes > maxOutputBytes) {
        const remaining = Math.max(0, maxOutputBytes - (totalOutputBytes - buf.length));
        if (remaining > 0) {
          const slice = buf.subarray(0, remaining).toString('utf8');
          if (streamName === 'stdout') onStdout(slice);
          else onStderr(slice);
        }
        stop('OUTPUT_LIMIT_EXCEEDED');
        return;
      }
      const text = buf.toString('utf8');
      if (streamName === 'stdout') onStdout(text);
      else onStderr(text);
    };

    child.stdout?.on('data', (chunk) => handleChunk('stdout', chunk));
    child.stderr?.on('data', (chunk) => handleChunk('stderr', chunk));
    child.on('error', (err) => finish(null, null, err?.message || 'Failed to spawn container runtime.'));
    child.on('close', (code, signal) => finish(code, signal, null));

    return {
      containerName,
      startupMs,
      dockerArgs,
      writeStdin,
      endStdin,
      stop,
      isFinished: () => finished,
    };
  } catch (err) {
    finish(null, null, err?.message || 'Container preparation failed.');
    return {
      containerName,
      startupMs: 0,
      dockerArgs: [],
      writeStdin: () => false,
      endStdin: () => {},
      stop: () => {},
      isFinished: () => true,
    };
  }
}
