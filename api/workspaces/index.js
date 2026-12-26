import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import { handleWorkspacesCollection } from '../../server/ide/ideBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  try {
    const rawBody = req.method === 'POST' ? await readRequestBody(req, 320 * 1024) : '';
    return sendBffReply(res, await handleWorkspacesCollection(req, rawBody, { bff }));
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Workspaces API error.' } },
    });
  }
}
