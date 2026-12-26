import { getBffRuntime, readRequestBody, sendBffReply } from '../bffRuntime.js';
import { handleWorkspaceById, handleWorkspacesCollection } from '../ide/ideBffCore.js';

function readFirstParam(raw) {
  if (Array.isArray(raw)) return String(raw[0] ?? '');
  return String(raw ?? '');
}

/**
 * Shared HTTP dispatcher for:
 * - GET/POST              /api/workspaces
 * - GET/PUT/PATCH/DELETE  /api/workspaces/:workspaceId (rewritten to /api/workspaces?__workspaceId=:workspaceId)
 */
export async function handleWorkspacesHttp(req, res, deps = {}) {
  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const method = String(req.method || 'GET').toUpperCase();
  const pathMatch = parsedUrl.pathname.match(/^\/api\/workspaces\/([^/]+)\/?$/);

  if (
    parsedUrl.pathname.startsWith('/api/workspaces/') &&
    parsedUrl.pathname !== '/api/workspaces/' &&
    !pathMatch
  ) {
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: { error: { message: 'Unknown workspace route.' } },
    });
  }

  let workspaceId = '';
  if (pathMatch) {
    try {
      workspaceId = decodeURIComponent(pathMatch[1]).trim();
    } catch {
      return sendBffReply(res, {
        status: 400,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        body: { error: { message: 'Invalid workspace ID encoding.' } },
      });
    }
  } else {
    const rawId = readFirstParam(
      req.query?.__workspaceId ?? parsedUrl.searchParams.get('__workspaceId')
    ).trim();
    if (rawId) {
      try {
        workspaceId = decodeURIComponent(rawId).trim();
      } catch {
        return sendBffReply(res, {
          status: 400,
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
          body: { error: { message: 'Invalid workspace ID encoding.' } },
        });
      }
    }
  }

  const bff = deps.bff || getBffRuntime();
  try {
    if (workspaceId) {
      const rawBody =
        method === 'PUT' || method === 'PATCH'
          ? await readRequestBody(req, 320 * 1024)
          : '';
      return sendBffReply(
        res,
        await handleWorkspaceById(req, workspaceId, rawBody, {
          bff,
          workspaceStore: deps.workspaceStore,
        })
      );
    }

    const rawBody = method === 'POST' ? await readRequestBody(req, 320 * 1024) : '';
    return sendBffReply(
      res,
      await handleWorkspacesCollection(req, rawBody, {
        bff,
        workspaceStore: deps.workspaceStore,
      })
    );
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: {
        error: {
          message: workspaceId ? 'Workspace API error.' : 'Workspaces API error.',
        },
      },
    });
  }
}
