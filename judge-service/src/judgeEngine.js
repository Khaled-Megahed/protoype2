import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ARENA_PRIVATE_BANK } from '../../server/arena/private/hiddenBank.js';
import { ARENA_PUBLIC_CATALOG } from '../../server/arena/problems/publicCatalog.js';

export const DEFAULT_JUDGE_IMAGE = 'simular-python-judge:3.12';
const MAX_CHILD_OUTPUT_BYTES = 256 * 1024;
const DEFAULT_TIME_LIMIT_MS = 2500;

/**
 * Minimal untrusted child runner.
 * SECURITY INVARIANT:
 * This script NEVER receives expected outputs, hidden test counts, or secrets.
 * It only evaluates `solve(raw_input)` on inputs streamed via stdin and prints
 * JSON candidate outputs to stdout for the trusted parent process to grade.
 */
const UNTRUSTED_RUNNER_PY = `
import json, sys, time, traceback

def main():
    raw_payload = sys.stdin.read()
    try:
        inputs = json.loads(raw_payload)
    except Exception:
        print(json.dumps({"fatalError": "Invalid runner input"}))
        return

    ns = {"__name__": "__main__"}
    try:
        with open("solution.py", "r", encoding="utf-8") as f:
            src = f.read()
        code = compile(src, "solution.py", "exec")
        exec(code, ns)
    except BaseException as exc:
        print(json.dumps({
            "fatalError": f"{type(exc).__name__}: {exc}",
            "errorType": type(exc).__name__,
        }))
        return

    solve_fn = ns.get("solve")
    if not callable(solve_fn):
        print(json.dumps({
            "fatalError": "Function solve(raw_input) must be defined.",
            "errorType": "NameError",
        }))
        return

    results = []
    for idx, inp in enumerate(inputs):
        t0 = time.perf_counter()
        try:
            val = solve_fn(inp)
            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            # Ensure JSON-serializable candidate value
            encoded = json.dumps(val)
            decoded = json.loads(encoded)
            results.append({"index": idx, "ok": True, "value": decoded, "runtimeMs": elapsed_ms})
        except MemoryError:
            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            results.append({"index": idx, "ok": False, "errorType": "MemoryError", "error": "Memory limit exceeded.", "runtimeMs": elapsed_ms})
            break
        except BaseException as exc:
            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            results.append({"index": idx, "ok": False, "errorType": type(exc).__name__, "error": str(exc)[:240], "runtimeMs": elapsed_ms})
            break

    print(json.dumps({"results": results}))

if __name__ == "__main__":
    main()
`;

function canonicalJson(val) {
  if (val === null || typeof val !== 'object') return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(canonicalJson).join(',')}]`;
  const keys = Object.keys(val).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(val[k])}`).join(',')}}`;
}

function detectLocalPython() {
  for (const bin of ['python3', 'python']) {
    const res = spawnSync(bin, ['--version'], { encoding: 'utf8', timeout: 3000, windowsHide: true });
    if (!res.error && res.status === 0) return bin;
  }
  return null;
}

export function probeJudgeDocker() {
  const res = spawnSync('docker', ['info', '--format', '{{json .}}'], {
    encoding: 'utf8',
    timeout: 4000,
    windowsHide: true,
  });
  if (res.error || res.status !== 0) {
    return { dockerAvailable: false, osType: null, hasGvisor: false, runtimes: [] };
  }
  try {
    const parsed = JSON.parse(res.stdout || '{}');
    const runtimes = parsed.Runtimes && typeof parsed.Runtimes === 'object' ? Object.keys(parsed.Runtimes) : [];
    return {
      dockerAvailable: true,
      osType: parsed.OSType || null,
      hasGvisor: runtimes.includes('runsc'),
      runtimes,
    };
  } catch {
    return { dockerAvailable: false, osType: null, hasGvisor: false, runtimes: [] };
  }
}

/**
 * Selects Judge isolation runtime with strict production fail-closed semantics.
 * NEVER falls back to unisolated host subprocess or ordinary runc in production!
 */
export function selectJudgeRuntime({
  probeResult = null,
  nodeEnv = process.env.NODE_ENV || 'development',
  requireContainer = process.env.REQUIRE_GVISOR === 'true',
} = {}) {
  const strict = Boolean(requireContainer) || nodeEnv === 'production';
  const probe = probeResult || probeJudgeDocker();

  if (probe.dockerAvailable && probe.osType === 'linux' && probe.hasGvisor) {
    return {
      ok: true,
      mode: 'container-gvisor',
      executionIsolation: 'container-gvisor',
      productionIsolated: true,
      runtime: 'runsc',
      reason: null,
    };
  }

  if (strict) {
    return {
      ok: false,
      mode: 'unavailable',
      executionIsolation: 'unavailable',
      productionIsolated: false,
      errorCode: 'JUDGE_GVISOR_UNAVAILABLE',
      reason: 'Production fail-closed: isolated Linux container runtime with gVisor (runsc) is required for Judge execution.',
    };
  }

  return {
    ok: true,
    mode: 'local-dev-subprocess',
    executionIsolation: 'local-dev-subprocess-unisolated',
    productionIsolated: false,
    runtime: null,
    reason: 'Non-production local dev fallback using scrubbed Python subprocess (-I, empty env). Not suitable for hostile untrusted internet code.',
  };
}

function buildContainerJudgeArgs({ containerName, workDir, image = DEFAULT_JUDGE_IMAGE, runtime = 'runsc' }) {
  return [
    'run',
    '--rm',
    '-i',
    '--name',
    containerName,
    '--runtime',
    runtime,
    '--network=none',
    '--read-only',
    '--cap-drop=ALL',
    '--security-opt=no-new-privileges:true',
    '--user=10002:10002',
    '--pids-limit=16',
    '--memory=128m',
    '--memory-swap=128m',
    '--cpus=1.0',
    '--tmpfs',
    '/tmp:rw,noexec,nosuid,size=8m',
    '-v',
    `${workDir}:/judge:ro`,
    '-w',
    '/judge',
    image,
    'python3',
    '-u',
    '-I',
    '/judge/runner.py',
  ];
}

function runChildProcess({ cmd, args, cwd, env, stdinData, timeoutMs, maxOutputBytes, onCleanup }) {
  return new Promise((resolve) => {
    const startMs = Date.now();
    let stdoutBuf = Buffer.alloc(0);
    let stderrBuf = Buffer.alloc(0);
    let timedOut = false;
    let outputExceeded = false;
    let settled = false;

    const finish = (outcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      onCleanup?.();
      resolve({
        ...outcome,
        durationMs: Math.max(0, Date.now() - startMs),
        stdout: stdoutBuf.toString('utf8'),
        stderr: stderrBuf.toString('utf8'),
        timedOut,
        outputExceeded,
      });
    };

    let child;
    try {
      child = spawn(cmd, args, {
        cwd,
        env,
        stdio: ['pipe', 'pipe', 'pipe'],
        shell: false,
        windowsHide: true,
      });
    } catch (err) {
      finish({ exitCode: null, error: err?.message || 'Spawn failed.' });
      return;
    }

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGKILL');
      } catch {
        // Ignore
      }
      setTimeout(() => finish({ exitCode: null, signal: 'SIGKILL' }), 25);
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      if (stdoutBuf.length + chunk.length > maxOutputBytes) {
        outputExceeded = true;
        try { child.kill('SIGKILL'); } catch {}
        return;
      }
      stdoutBuf = Buffer.concat([stdoutBuf, chunk]);
    });

    child.stderr.on('data', (chunk) => {
      if (stderrBuf.length + chunk.length > maxOutputBytes) {
        outputExceeded = true;
        try { child.kill('SIGKILL'); } catch {}
        return;
      }
      stderrBuf = Buffer.concat([stderrBuf, chunk]);
    });

    child.on('error', (err) => finish({ exitCode: null, error: err?.message || 'Process error.' }));
    child.on('close', (code, signal) => finish({ exitCode: code, signal }));

    try {
      child.stdin.write(stdinData);
      child.stdin.end();
    } catch {
      // Child may have exited before stdin finished
    }
  });
}

function sanitizeErrorMessage(msg, workDir) {
  let clean = String(msg || '').slice(0, 300);
  if (workDir) clean = clean.replaceAll(workDir, '<sandbox>');
  return clean;
}

/**
 * Evaluates a submission against BOTH public sample tests and server-side hidden tests.
 * Trusted parent compares candidate outputs against expected values and emits
 * authoritative verdict: AC | WA | RE | TLE | MLE | IE.
 * NEVER leaks hidden test inputs or expected outputs!
 */
export async function evaluateArenaSubmission({
  slug,
  sourceCode,
  timeLimitMs = DEFAULT_TIME_LIMIT_MS,
  nodeEnv = process.env.NODE_ENV || 'development',
  requireContainer = process.env.REQUIRE_GVISOR === 'true',
  probeFn = probeJudgeDocker,
  pythonBin = null,
} = {}) {
  const problem = ARENA_PUBLIC_CATALOG.find((p) => p.slug === slug && p.publishedStatus === 'published');
  const priv = ARENA_PRIVATE_BANK[slug];
  if (!problem || !priv) {
    return {
      verdict: 'IE',
      passedCount: 0,
      totalCount: 0,
      runtimeMs: 0,
      executionIsolation: 'unavailable',
      productionIsolated: false,
      error: 'Problem not found in judge bank.',
    };
  }

  const runtimeChoice = selectJudgeRuntime({
    probeResult: probeFn(),
    nodeEnv,
    requireContainer,
  });

  if (!runtimeChoice.ok) {
    return {
      verdict: 'IE',
      passedCount: 0,
      totalCount: 0,
      runtimeMs: 0,
      executionIsolation: runtimeChoice.executionIsolation,
      productionIsolated: false,
      errorCode: runtimeChoice.errorCode,
      error: runtimeChoice.reason,
    };
  }

  const allTests = [...(problem.publicSampleTests || []), ...(priv.hiddenTests || [])];
  const totalCount = allTests.length;
  const inputsOnly = allTests.map((t) => t.input); // Expected values NEVER leave parent!
  const effectiveTimeoutMs = Math.min(Math.max(500, Number(timeLimitMs) || problem.timeLimitMs || DEFAULT_TIME_LIMIT_MS), 8000);

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'simular-judge-'));
  const containerName = `simular-judge-${crypto.randomBytes(6).toString('hex')}`;

  try {
    fs.writeFileSync(path.join(workDir, 'solution.py'), String(sourceCode || ''), 'utf8');
    fs.writeFileSync(path.join(workDir, 'runner.py'), UNTRUSTED_RUNNER_PY, 'utf8');

    let cmd;
    let args;
    let childEnv;
    let onCleanup = () => {};

    if (runtimeChoice.mode === 'container-gvisor') {
      cmd = 'docker';
      args = buildContainerJudgeArgs({ containerName, workDir, runtime: runtimeChoice.runtime });
      childEnv = {};
      onCleanup = () => {
        try {
          spawnSync('docker', ['rm', '-f', containerName], { stdio: 'ignore', windowsHide: true, timeout: 3000 });
        } catch {
          // Ignore
        }
      };
    } else {
      const bin = pythonBin || detectLocalPython();
      if (!bin) {
        return {
          verdict: 'IE',
          passedCount: 0,
          totalCount,
          runtimeMs: 0,
          executionIsolation: runtimeChoice.executionIsolation,
          productionIsolated: false,
          error: 'Python 3 interpreter not available for local dev judge.',
        };
      }
      cmd = bin;
      args = ['-u', '-I', 'runner.py'];
      // Strictly scrubbed environment — zero API keys, zero DB creds, zero host secrets!
      childEnv = {
        PYTHONDONTWRITEBYTECODE: '1',
        PYTHONIOENCODING: 'utf-8',
      };
    }

    const execRes = await runChildProcess({
      cmd,
      args,
      cwd: workDir,
      env: childEnv,
      stdinData: JSON.stringify(inputsOnly),
      timeoutMs: effectiveTimeoutMs,
      maxOutputBytes: MAX_CHILD_OUTPUT_BYTES,
      onCleanup,
    });

    if (execRes.timedOut) {
      return {
        verdict: 'TLE',
        passedCount: 0,
        totalCount,
        runtimeMs: execRes.durationMs,
        executionIsolation: runtimeChoice.executionIsolation,
        productionIsolated: runtimeChoice.productionIsolated,
        message: 'Time limit exceeded.',
      };
    }

    if (execRes.exitCode === 137) {
      return {
        verdict: 'MLE',
        passedCount: 0,
        totalCount,
        runtimeMs: execRes.durationMs,
        executionIsolation: runtimeChoice.executionIsolation,
        productionIsolated: runtimeChoice.productionIsolated,
        message: 'Memory limit exceeded.',
      };
    }

    if (execRes.outputExceeded) {
      return {
        verdict: 'RE',
        passedCount: 0,
        totalCount,
        runtimeMs: execRes.durationMs,
        executionIsolation: runtimeChoice.executionIsolation,
        productionIsolated: runtimeChoice.productionIsolated,
        message: 'Output size limit exceeded.',
      };
    }

    if (execRes.error) {
      return {
        verdict: 'IE',
        passedCount: 0,
        totalCount,
        runtimeMs: execRes.durationMs,
        executionIsolation: runtimeChoice.executionIsolation,
        productionIsolated: runtimeChoice.productionIsolated,
        message: sanitizeErrorMessage(execRes.error, workDir),
      };
    }

    let parsed;
    try {
      const lines = execRes.stdout.trim().split(/\r?\n/).filter(Boolean);
      parsed = JSON.parse(lines[lines.length - 1] || '{}');
    } catch {
      return {
        verdict: 'RE',
        passedCount: 0,
        totalCount,
        runtimeMs: execRes.durationMs,
        executionIsolation: runtimeChoice.executionIsolation,
        productionIsolated: runtimeChoice.productionIsolated,
        message: sanitizeErrorMessage(execRes.stderr || 'Solution did not produce valid judge output.', workDir),
      };
    }

    if (parsed.fatalError) {
      const isMle = parsed.errorType === 'MemoryError';
      return {
        verdict: isMle ? 'MLE' : 'RE',
        passedCount: 0,
        totalCount,
        runtimeMs: execRes.durationMs,
        executionIsolation: runtimeChoice.executionIsolation,
        productionIsolated: runtimeChoice.productionIsolated,
        errorType: parsed.errorType || 'RuntimeError',
        message: sanitizeErrorMessage(parsed.fatalError, workDir),
      };
    }

    const results = Array.isArray(parsed.results) ? parsed.results : [];
    let passedCount = 0;

    // Trusted parent compares candidate outputs against private expected results.
    for (let i = 0; i < totalCount; i += 1) {
      const resEntry = results[i];
      if (!resEntry) {
        return {
          verdict: 'RE',
          passedCount,
          totalCount,
          runtimeMs: execRes.durationMs,
          executionIsolation: runtimeChoice.executionIsolation,
          productionIsolated: runtimeChoice.productionIsolated,
          failedTestNumber: i + 1,
          message: 'Execution terminated before completing all tests.',
        };
      }
      if (!resEntry.ok) {
        return {
          verdict: resEntry.errorType === 'MemoryError' ? 'MLE' : 'RE',
          passedCount,
          totalCount,
          runtimeMs: execRes.durationMs,
          executionIsolation: runtimeChoice.executionIsolation,
          productionIsolated: runtimeChoice.productionIsolated,
          failedTestNumber: i + 1,
          errorType: resEntry.errorType || 'RuntimeError',
          message: sanitizeErrorMessage(resEntry.error || 'Runtime error.', workDir),
        };
      }
      if (canonicalJson(resEntry.value) !== canonicalJson(allTests[i].expected)) {
        // NEVER include hidden test input or hidden expected output in WA response!
        return {
          verdict: 'WA',
          passedCount,
          totalCount,
          runtimeMs: execRes.durationMs,
          executionIsolation: runtimeChoice.executionIsolation,
          productionIsolated: runtimeChoice.productionIsolated,
          failedTestNumber: i + 1,
          isHiddenTest: i >= (problem.publicSampleTests || []).length,
          message: `Wrong Answer on test case #${i + 1}.`,
        };
      }
      passedCount += 1;
    }

    return {
      verdict: 'AC',
      passedCount,
      totalCount,
      runtimeMs: execRes.durationMs,
      executionIsolation: runtimeChoice.executionIsolation,
      productionIsolated: runtimeChoice.productionIsolated,
      message: `Accepted (${passedCount}/${totalCount} tests passed).`,
    };
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup race
    }
  }
}
