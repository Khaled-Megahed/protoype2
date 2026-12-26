import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import { PassThrough } from 'node:stream';
import { describe, it } from 'node:test';
import {
  buildHardenedDockerArgs,
  startDisposableContainerRun,
} from '../src/containerManager.js';
import { createExecutionGatewayServer } from '../src/executionGateway.js';
import { selectContainerRuntime } from '../src/runtimeProbe.js';

function signTestToken(claims, secret) {
  const body = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body, 'utf8').digest('base64url');
  return `${body}.${sig}`;
}

function createFakeSpawn({ onStart = () => {}, onKill = () => {} } = {}) {
  const calls = [];
  const spawnImpl = (cmd, args) => {
    calls.push({ cmd, args });
    const proc = new EventEmitter();
    proc.stdin = new PassThrough();
    proc.stdout = new PassThrough();
    proc.stderr = new PassThrough();
    proc.kill = (signal = 'SIGKILL') => {
      onKill({ cmd, args, signal });
      proc.emit('close', null, signal);
    };
    if (cmd === 'docker' && args[0] === 'run') {
      queueMicrotask(() => onStart(proc, args));
    } else if (cmd === 'docker' && args[0] === 'rm') {
      queueMicrotask(() => proc.emit('close', 0, null));
    }
    return proc;
  };
  return { spawnImpl, calls };
}

describe('Execution Service: Hardened Docker, gVisor Fail-Closed & WebSocket Gateway', () => {
  it('builds strictly hardened docker run args with no socket, no network, non-root, and image allowlist', () => {
    const args = buildHardenedDockerArgs({
      containerName: 'simular-run-test-1234',
      stagingDir: '/tmp/simular-job-abc',
      entrypoint: 'main.py',
      runtime: 'runsc',
    });

    assert.equal(args.includes('--network=none'), true);
    assert.equal(args.includes('--read-only'), true);
    assert.equal(args.includes('--cap-drop=ALL'), true);
    assert.equal(args.includes('--security-opt=no-new-privileges:true'), true);
    assert.equal(args.includes('--user=10001:10001'), true);
    assert.equal(args.includes('--runtime=runsc'), true);
    assert.equal(args.some((a) => a.includes('docker.sock')), false);

    assert.throws(() =>
      buildHardenedDockerArgs({
        containerName: 'simular-run-test-1234',
        stagingDir: '/tmp/x',
        image: 'evil/arbitrary-image:latest',
      })
    );
    assert.throws(() =>
      buildHardenedDockerArgs({
        containerName: 'simular-run-test-1234',
        stagingDir: '/tmp/x',
        entrypoint: '../escape.py',
      })
    );
  });

  it('refuses silent fallback to runc when requireGvisor or production is enabled', () => {
    const probeWithoutGvisor = {
      dockerAvailable: true,
      osType: 'linux',
      runtimes: ['runc'],
      hasGvisor: false,
    };
    const prodChoice = selectContainerRuntime({ probeResult: probeWithoutGvisor, nodeEnv: 'production' });
    assert.equal(prodChoice.ok, false);
    assert.equal(prodChoice.errorCode, 'GVISOR_UNAVAILABLE');

    const devChoice = selectContainerRuntime({ probeResult: probeWithoutGvisor, nodeEnv: 'development', requireGvisor: false });
    assert.equal(devChoice.ok, true);
    assert.equal(devChoice.runtimeMode, 'runc-dev-non-production');
    assert.equal(devChoice.gvisorVerified, false);

    const gvisorProbe = { ...probeWithoutGvisor, runtimes: ['runc', 'runsc'], hasGvisor: true };
    const verifiedChoice = selectContainerRuntime({ probeResult: gvisorProbe, nodeEnv: 'production' });
    assert.equal(verifiedChoice.ok, true);
    assert.equal(verifiedChoice.runtime, 'runsc');
    assert.equal(verifiedChoice.gvisorVerified, true);
  });

  it('enforces wall-time timeout, output cap, and deterministic container cleanup', async () => {
    // 1. Timeout kill
    const timeoutFake = createFakeSpawn();
    const timeoutExit = await new Promise((resolve) => {
      startDisposableContainerRun({
        jobId: 'timeout-job',
        files: [{ path: 'main.py', content: 'while True: pass' }],
        wallTimeMs: 60,
        spawnImpl: timeoutFake.spawnImpl,
        onExit: resolve,
      });
    });
    assert.equal(timeoutExit.timedOut, true);
    assert.equal(timeoutExit.containerCleaned, true);
    assert.equal(timeoutFake.calls.some((c) => c.args[0] === 'rm' && c.args[1] === '-f'), true);

    // 2. Output cap kill
    const outputFake = createFakeSpawn({
      onStart(proc) {
        proc.stdout.write('A'.repeat(200));
      },
    });
    const outputExit = await new Promise((resolve) => {
      startDisposableContainerRun({
        jobId: 'output-job',
        files: [{ path: 'main.py', content: 'print("A"*200)' }],
        maxOutputBytes: 64,
        spawnImpl: outputFake.spawnImpl,
        onExit: resolve,
      });
    });
    assert.equal(outputExit.outputLimitExceeded, true);
    assert.equal(outputExit.containerCleaned, true);
  });

  it('streams stdin/stdout over RFC 6455 WebSocket, rejects cross-user access, and cleans up on disconnect', async () => {
    const secret = 'ws-gateway-test-secret-123456';
    let lastProc = null;
    let disconnectKilled = false;

    const { server } = createExecutionGatewayServer({
      gatewaySecret: secret,
      requireGvisor: false,
      nodeEnv: 'test',
      probeFn: () => ({ dockerAvailable: true, osType: 'linux', runtimes: ['runsc'], hasGvisor: true }),
      runContainerFn: (opts) => {
        const fake = createFakeSpawn({
          onStart(proc) {
            lastProc = proc;
            proc.stdout.write('Name? ');
            proc.stdin.on('data', (d) => {
              const name = d.toString('utf8').trim();
              proc.stdout.write(`Hello ${name}\n`);
              proc.emit('close', 0, null);
            });
          },
          onKill() {
            disconnectKilled = true;
          },
        });
        return startDisposableContainerRun({ ...opts, spawnImpl: fake.spawnImpl });
      },
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    try {
      // Register job for user-a
      const regRes = await fetch(`http://127.0.0.1:${port}/internal/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-simular-gateway-secret': secret },
        body: JSON.stringify({
          jobId: 'ws-job-1',
          userId: 'user-a',
          workspaceId: 'ws-1',
          entrypoint: 'main.py',
          files: [{ path: 'main.py', content: 'print(input())' }],
        }),
      });
      assert.equal(regRes.status, 201);

      // Cross-user WS token (user-b) must be rejected before starting execution
      const wrongUserToken = signTestToken(
        { jobId: 'ws-job-1', userId: 'user-b', workspaceId: 'ws-1', exp: Math.floor(Date.now() / 1000) + 60 },
        secret
      );
      await assert.rejects(
        () =>
          new Promise((resolve, reject) => {
            const badWs = new WebSocket(`ws://127.0.0.1:${port}/ws/jobs/ws-job-1?token=${wrongUserToken}`);
            badWs.onopen = () => resolve('opened');
            badWs.onerror = () => reject(new Error('rejected'));
          })
      );

      // Authorized WS run with interactive stdin
      const goodToken = signTestToken(
        { jobId: 'ws-job-1', userId: 'user-a', workspaceId: 'ws-1', exp: Math.floor(Date.now() / 1000) + 60 },
        secret
      );
      const events = [];
      await new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/jobs/ws-job-1?token=${goodToken}`);
        ws.onmessage = (ev) => {
          const msg = JSON.parse(ev.data);
          events.push(msg);
          if (msg.type === 'stdout' && msg.data.includes('Name?')) {
            ws.send(JSON.stringify({ type: 'stdin', data: 'Simo\n' }));
          }
          if (msg.type === 'exit') {
            ws.close();
            resolve();
          }
        };
        ws.onerror = reject;
      });

      assert.equal(events.some((e) => e.type === 'stdout' && e.data.includes('Hello Simo')), true);
      const exitEvt = events.find((e) => e.type === 'exit');
      assert.equal(exitEvt.exitCode, 0);
      assert.equal(exitEvt.containerCleaned, true);

      // Disconnect triggers cleanup on hanging container
      await fetch(`http://127.0.0.1:${port}/internal/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-simular-gateway-secret': secret },
        body: JSON.stringify({
          jobId: 'ws-job-2',
          userId: 'user-a',
          workspaceId: 'ws-1',
          entrypoint: 'main.py',
          files: [{ path: 'main.py', content: 'while True: pass' }],
        }),
      });
      const tok2 = signTestToken(
        { jobId: 'ws-job-2', userId: 'user-a', workspaceId: 'ws-1', exp: Math.floor(Date.now() / 1000) + 60 },
        secret
      );
      await new Promise((resolve) => {
        const ws2 = new WebSocket(`ws://127.0.0.1:${port}/ws/jobs/ws-job-2?token=${tok2}`);
        ws2.onmessage = (ev) => {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'status' && msg.state === 'running') {
            ws2.close();
            setTimeout(resolve, 60);
          }
        };
      });
      assert.ok(lastProc);
      assert.equal(disconnectKilled, true);
    } finally {
      server.close();
    }
  });
});
