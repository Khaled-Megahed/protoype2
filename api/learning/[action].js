import {
  handleGetLearningState,
  handlePrototypeImport,
  handleSyncLearningState,
} from '../../server/auth/learningSyncCore.js';
import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';

export default async function handler(req, res) {
  const action = String(req.query?.action || (req.url || '').split('?')[0].split('/').pop() || '').trim();
  const runtime = getBffRuntime();

  try {
    if (action === 'state' && req.method === 'GET') {
      return sendBffReply(res, await handleGetLearningState(req, runtime));
    }
    if (action === 'sync' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 256 * 1024);
      return sendBffReply(res, await handleSyncLearningState(req, rawBody, runtime));
    }
    if (action === 'import-prototype' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 256 * 1024);
      return sendBffReply(res, await handlePrototypeImport(req, rawBody, runtime));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown learning action or method.' } },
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
      body: { error: { message: 'Learning sync handler error.' } },
    });
  }
}
