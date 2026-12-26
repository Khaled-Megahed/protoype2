import { runPython } from './pythonRunner';

async function apiJson(url, { method = 'GET', body = null } = {}) {
  const init = {
    method,
    credentials: 'include',
    headers: {},
  };
  if (body !== null) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetch(url, init);
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

export function listWorkspaces() {
  return apiJson('/api/workspaces');
}

export function createWorkspace({ name, entrypoint = 'main.py', files = null }) {
  return apiJson('/api/workspaces', {
    method: 'POST',
    body: { name, entrypoint, files },
  });
}

export function getWorkspace(id) {
  return apiJson(`/api/workspaces/${encodeURIComponent(id)}`);
}

export function saveWorkspace(id, { expectedVersion, name, entrypoint, files }) {
  return apiJson(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: { expectedVersion, name, entrypoint, files },
  });
}

export function deleteWorkspace(id) {
  return apiJson(`/api/workspaces/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function getIdeRuntimeStatus() {
  return apiJson('/api/ide/status');
}

export function createIdeJob({ workspaceId, entrypoint }) {
  return apiJson('/api/ide/jobs', {
    method: 'POST',
    body: { workspaceId, entrypoint },
  });
}

export function stopIdeJob(jobId) {
  return apiJson('/api/ide/stop', {
    method: 'POST',
    body: { jobId },
  });
}

/**
 * Controlled Pyodide fallback for ordinary Python scripts (print, simulated input lines,
 * exceptions, tracebacks) when the Linux container execution service is offline.
 */
export async function runFreePythonFallback({ code, stdinText = '', timeoutMs = 5000 }) {
  const start = performance.now();
  const escapedStdin = JSON.stringify(String(stdinText || ''));
  const wrapperSetup = `
import io as __sim_io
import sys as __sim_sys
__sim_sys.stdin = __sim_io.StringIO(${escapedStdin})
def input(prompt=""):
    if prompt:
        print(prompt, end="")
    line = __sim_sys.stdin.readline()
    if line == "":
        raise EOFError("EOF when reading a line")
    return line.rstrip("\\r\\n")
`;
  const result = await runPython({
    setup: wrapperSetup,
    code,
    input: '',
    requireSolve: false,
    timeoutMs,
  });
  const durationMs = Math.round(performance.now() - start);
  return {
    stdout: result.stdout || '',
    stderr: result.stderr || (result.traceback || result.error || ''),
    exitCode: result.ok ? 0 : result.timedOut ? 124 : 1,
    timedOut: Boolean(result.timedOut),
    durationMs,
    runtimeMode: 'pyodide-fallback',
  };
}

export function connectIdeJobWebSocket({
  wsUrl,
  onStatus = () => {},
  onStdout = () => {},
  onStderr = () => {},
  onExit = () => {},
  onError = () => {},
}) {
  const ws = new WebSocket(wsUrl);
  let closedByExit = false;

  ws.onmessage = (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg.type === 'status') onStatus(msg);
    else if (msg.type === 'stdout') onStdout(msg.data || '');
    else if (msg.type === 'stderr') onStderr(msg.data || '');
    else if (msg.type === 'exit') {
      closedByExit = true;
      onExit(msg);
    }
  };

  ws.onerror = () => {
    onError(new Error('WebSocket connection to execution gateway failed.'));
  };

  ws.onclose = () => {
    if (!closedByExit) {
      onExit({ exitCode: null, stopped: true, reason: 'CONNECTION_CLOSED' });
    }
  };

  return {
    sendStdin(text) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'stdin', data: text }));
      }
    },
    sendEof() {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'eof' }));
      }
    },
    stop() {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'stop' }));
      }
      ws.close();
    },
  };
}
