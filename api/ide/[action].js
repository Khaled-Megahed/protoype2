import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import { handleCreateIdeJob, handleIdeStatus, handleStopIdeJob } from '../../server/ide/ideBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  const action = String(req.query?.action || (req.url || '').split('?')[0].split('/').pop() || '').trim();
  try {
    if (action === 'status' && req.method === 'GET') {
      return sendBffReply(res, await handleIdeStatus({ bff }));
    }
    if (action === 'jobs' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 256 * 1024);
      return sendBffReply(res, await handleCreateIdeJob(req, rawBody, { bff }));
    }
    if (action === 'stop' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 8 * 1024);
      return sendBffReply(res, await handleStopIdeJob(req, rawBody, { bff }));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown IDE action or method.' } },
    });
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'IDE API error.' } },
    });
  }
}
