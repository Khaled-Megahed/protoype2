import { spawnSync } from 'node:child_process';

export const DEFAULT_SANDBOX_IMAGE = 'simular-python-sandbox:3.12';

export function probeDockerRuntime({ image = DEFAULT_SANDBOX_IMAGE } = {}) {
  const infoRes = spawnSync('docker', ['info', '--format', '{{json .}}'], {
    encoding: 'utf8',
    timeout: 5000,
    windowsHide: true,
  });

  if (infoRes.error || infoRes.status !== 0) {
    return {
      dockerAvailable: false,
      osType: null,
      serverVersion: null,
      runtimes: [],
      hasGvisor: false,
      imagePresent: false,
      error: infoRes.stderr?.trim() || infoRes.error?.message || 'Docker daemon is unreachable.',
    };
  }

  let parsed = {};
  try {
    parsed = JSON.parse(infoRes.stdout || '{}');
  } catch {
    return {
      dockerAvailable: false,
      osType: null,
      serverVersion: null,
      runtimes: [],
      hasGvisor: false,
      imagePresent: false,
      error: 'Unable to parse docker info output.',
    };
  }

  const runtimes = parsed.Runtimes && typeof parsed.Runtimes === 'object' ? Object.keys(parsed.Runtimes) : [];
  const hasGvisor = runtimes.includes('runsc');

  const imgRes = spawnSync('docker', ['image', 'inspect', image], {
    encoding: 'utf8',
    timeout: 5000,
    windowsHide: true,
  });

  return {
    dockerAvailable: true,
    osType: parsed.OSType || null,
    serverVersion: parsed.ServerVersion || null,
    runtimes,
    hasGvisor,
    imagePresent: imgRes.status === 0,
    error: null,
  };
}

/**
 * Selects container runtime with fail-closed gVisor enforcement in production.
 * In production or when REQUIRE_GVISOR=true, NEVER silently falls back to runc!
 */
export function selectContainerRuntime({
  probeResult,
  requireGvisor = false,
  nodeEnv = process.env.NODE_ENV || 'development',
} = {}) {
  const strictGvisor = Boolean(requireGvisor) || nodeEnv === 'production';

  if (!probeResult?.dockerAvailable) {
    return {
      ok: false,
      containerReady: false,
      runtime: null,
      runtimeMode: 'unavailable',
      gvisorVerified: false,
      reason: probeResult?.error || 'Docker daemon unavailable.',
    };
  }

  if (probeResult.osType && probeResult.osType !== 'linux') {
    return {
      ok: false,
      containerReady: false,
      runtime: null,
      runtimeMode: 'unavailable',
      gvisorVerified: false,
      reason: `Unsupported container OS "${probeResult.osType}". Linux containers are required.`,
    };
  }

  if (probeResult.hasGvisor) {
    return {
      ok: true,
      containerReady: true,
      runtime: 'runsc',
      runtimeMode: 'runsc',
      gvisorVerified: true,
      reason: null,
    };
  }

  if (strictGvisor) {
    return {
      ok: false,
      containerReady: false,
      runtime: null,
      runtimeMode: 'unavailable',
      gvisorVerified: false,
      errorCode: 'GVISOR_UNAVAILABLE',
      reason:
        'Production fail-closed policy: gVisor (runsc) runtime is not installed on this host. Refusing silent fallback to runc.',
    };
  }

  return {
    ok: true,
    containerReady: true,
    runtime: null,
    runtimeMode: 'runc-dev-non-production',
    gvisorVerified: false,
    reason: 'Running with standard runc in non-production local development only.',
  };
}
