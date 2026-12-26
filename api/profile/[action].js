import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import { handleGetProfileSummary, handleUpdateProfile } from '../../server/profile/profileBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const action = String(req.query?.action || parsedUrl.pathname.split('/').pop() || '').trim();

  try {
    if (action === 'summary' && req.method === 'GET') {
      return sendBffReply(res, await handleGetProfileSummary(req, { bff }));
    }
    if (action === 'update' && (req.method === 'POST' || req.method === 'PUT')) {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleUpdateProfile(req, rawBody, { bff }));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown profile action or method.' } },
    });
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Profile API error.' } },
    });
  }
}
