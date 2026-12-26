import {
  handleAuthLogin,
  handleAuthLogout,
  handleAuthRecover,
  handleAuthRefresh,
  handleAuthRegister,
  handleAuthSession,
} from '../../server/auth/authBffCore.js';
import { handleAuthEnterDemo } from '../../server/auth/demoSession.js';
import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';

export default async function handler(req, res) {
  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const action = String(req.query?.action || parsedUrl.pathname.split('/').pop() || '').trim();
  const retiredFlag = String(
    Array.isArray(req.query?.__retired)
      ? req.query.__retired[0]
      : (req.query?.__retired ?? parsedUrl.searchParams.get('__retired') ?? '')
  ).trim();
  const isRetiredGuest =
    parsedUrl.pathname === '/api/guest' ||
    parsedUrl.pathname.startsWith('/api/guest/') ||
    (action === 'guest-retired' && retiredFlag === 'guest');

  if (isRetiredGuest) {
    return sendBffReply(res, {
      status: 410,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: {
        error: {
          code: 'GUEST_MODE_RETIRED',
          message: 'Guest session endpoint has been retired. Use /api/auth/session.',
        },
      },
    });
  }

  const runtime = getBffRuntime();

  try {
    if (action === 'session' && req.method === 'GET') {
      return sendBffReply(res, await handleAuthSession(req, runtime));
    }
    if (action === 'register' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 32 * 1024);
      return sendBffReply(res, await handleAuthRegister(req, rawBody, runtime));
    }
    if (action === 'login' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 32 * 1024);
      return sendBffReply(res, await handleAuthLogin(req, rawBody, runtime));
    }
    if (action === 'refresh' && req.method === 'POST') {
      return sendBffReply(res, await handleAuthRefresh(req, runtime));
    }
    if (action === 'logout' && req.method === 'POST') {
      return sendBffReply(res, await handleAuthLogout(req, runtime));
    }
    if (action === 'demo' && req.method === 'POST') {
      return sendBffReply(res, await handleAuthEnterDemo(req, runtime));
    }
    if (action === 'recover' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleAuthRecover(req, rawBody, runtime));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown auth action or method.' } },
    });
  } catch (err) {
    if (err?.code === 'PAYLOAD_TOO_LARGE') {
      return sendBffReply(res, {
        status: 413,
        headers: { 'Content-Type': 'application/json' },
        body: { error: { message: 'Request payload too large.' } },
      });
    }
    return sendBffReply(res, {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Auth handler error.' } },
    });
  }
}
