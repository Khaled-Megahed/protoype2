import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import {
  handleAssessmentHistory,
  handleListBlueprints,
  handleStartAssessment,
  handleSubmitAssessment,
} from '../../server/assessments/assessmentBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  const action = String(req.query?.action || parsedUrl.pathname.split('/').pop() || '').trim();

  try {
    if (action === 'blueprints' && req.method === 'GET') {
      return sendBffReply(res, handleListBlueprints());
    }
    if (action === 'start' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleStartAssessment(req, rawBody, { bff }));
    }
    if (action === 'submit' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 32 * 1024);
      return sendBffReply(res, await handleSubmitAssessment(req, rawBody, { bff }));
    }
    if (action === 'history' && req.method === 'GET') {
      return sendBffReply(res, await handleAssessmentHistory(req, query, { bff }));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown assessment action or method.' } },
    });
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Assessment API error.' } },
    });
  }
}
