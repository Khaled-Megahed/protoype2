import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import { handleWorkspaceById } from '../../server/ide/ideBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  const id = String(req.query?.id || (req.url || '').split('?')[0].split('/').pop() || '').trim();
  try {
    const rawBody = req.method === 'PUT' || req.method === 'PATCH' ? await readRequestBody(req, 320 * 1024) : '';
    return sendBffReply(res, await handleWorkspaceById(req, id, rawBody, { bff }));
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Workspace API error.' } },
    });
  }
}
