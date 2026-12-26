import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import {
  handleCreateSubmission,
  handleGetEditorial,
  handleGetProblem,
  handleListProblems,
  handleListSubmissions,
  handleMarkHintUsed,
} from '../../server/arena/arenaBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  const action = String(req.query?.action || parsedUrl.pathname.split('/').pop() || '').trim();

  try {
    if (action === 'problems' && req.method === 'GET') {
      return sendBffReply(res, handleListProblems(query));
    }
    if (action === 'problem' && req.method === 'GET') {
      return sendBffReply(res, handleGetProblem(req.query?.slug || query.slug));
    }
    if (action === 'editorial' && req.method === 'GET') {
      return sendBffReply(res, await handleGetEditorial(req, query, { bff }));
    }
    if (action === 'submit' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 80 * 1024);
      return sendBffReply(res, await handleCreateSubmission(req, rawBody, { bff }));
    }
    if (action === 'submissions' && req.method === 'GET') {
      return sendBffReply(res, await handleListSubmissions(req, query, { bff }));
    }
    if (action === 'hint-used' && req.method === 'POST') {
      const rawBody = await readRequestBody(req, 8 * 1024);
      return sendBffReply(res, await handleMarkHintUsed(req, rawBody, { bff }));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown arena action or method.' } },
    });
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Arena API error.' } },
    });
  }
}
