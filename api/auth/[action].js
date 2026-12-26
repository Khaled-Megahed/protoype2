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
  const action = String(req.query?.action || (req.url || '').split('?')[0].split('/').pop() || '').trim();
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
