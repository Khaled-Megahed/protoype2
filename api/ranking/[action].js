import { getBffRuntime, readRequestBody, sendBffReply } from '../../server/bffRuntime.js';
import {
  handleGetLeaderboard,
  handleGetRankingProfile,
  handleGetRankingSummary,
  handleUpdateRankingPreferences,
} from '../../server/ranking/rankingBffCore.js';

export default async function handler(req, res) {
  const bff = getBffRuntime();
  const parsedUrl = new URL(req.url || '/', 'http://127.0.0.1');
  const query = Object.fromEntries(parsedUrl.searchParams.entries());
  const action = String(req.query?.action || parsedUrl.pathname.split('/').pop() || '').trim();

  try {
    if (action === 'summary' && req.method === 'GET') {
      return sendBffReply(res, await handleGetRankingSummary(req, query, { bff }));
    }
    if (action === 'leaderboard' && req.method === 'GET') {
      return sendBffReply(res, await handleGetLeaderboard(req, query, { bff }));
    }
    if (action === 'profile' && req.method === 'GET') {
      return sendBffReply(res, await handleGetRankingProfile(req, query, { bff }));
    }
    if (action === 'preferences' && (req.method === 'POST' || req.method === 'PUT')) {
      const rawBody = await readRequestBody(req, 16 * 1024);
      return sendBffReply(res, await handleUpdateRankingPreferences(req, rawBody, { bff }));
    }
    return sendBffReply(res, {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Unknown ranking action or method.' } },
    });
  } catch (err) {
    return sendBffReply(res, {
      status: err?.code === 'PAYLOAD_TOO_LARGE' ? 413 : 500,
      headers: { 'Content-Type': 'application/json' },
      body: { error: { message: 'Ranking API error.' } },
    });
  }
}
