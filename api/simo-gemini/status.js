import {
  handleGeminiStatus,
  resolveServerGeminiKey,
} from '../../server/geminiProxyCore.js';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: { message: 'Method not allowed.' } }));
    return;
  }

  const result = handleGeminiStatus({
    keyResolver: () => resolveServerGeminiKey({ allowLegacyViteKey: false }),
  });

  res.statusCode = result.status;
  res.end(JSON.stringify(result.body));
}
